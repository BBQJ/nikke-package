import { calculate, derive, defaults } from "./math.js";
const pickup = ["free_jewel", "advanced_ticket"];
const pulls = [...pickup, "regular_ticket"];
const groups = {
  전체: pulls,
  픽업: pickup,
  뽑기: pulls,
  코더: ["core_hour", "grow_set_hour", "supply_box_1"],
  스킬칩: [
    "skill_1",
    "skill_2",
    "skill_3",
    "burst_1",
    "burst_2",
    "burst_3",
    "skill_choice",
    "burst_choice",
  ],
  모듈: ["custom_module"],
};
const check = (ok, msg) => {
  if (!ok) throw new Error(msg);
};
const fields = (x, keys) =>
  x &&
  typeof x === "object" &&
  !Array.isArray(x) &&
  Object.keys(x).sort().join(" ") === keys.split(" ").sort().join(" ") &&
  keys.split(" ").every((k) => Object.hasOwn(x, k));
const label = (x) =>
  typeof x === "string" &&
  x.trim() === x &&
  x.length > 0 &&
  x.length <= 120 &&
  !/[\x00-\x09\x0b-\x1f<>\u202a-\u202e\u2066-\u2069]/.test(x);
const id = (x) => typeof x === "string" && /^[a-z0-9][a-z0-9-]{0,59}$/.test(x);
const integer = (x, max) => Number.isSafeInteger(x) && x > 0 && x <= max;
const date = (x) =>
  typeof x === "string" &&
  /^20\d\d-\d\d-\d\d$/.test(x) &&
  Number.isFinite(Date.parse(x)) &&
  new Date(x).toISOString().slice(0, 10) === x;
const norm = (x) => x.normalize("NFC").replace(/\s/g, "");
const signature = (p) =>
  JSON.stringify([
    norm(p.name),
    p.price,
    p.limit,
    p.grants.map((g) => [g.resource_id, g.quantity]).sort(),
  ]);
export function period(p, now = Date.now()) {
  if (p.end && now >= Date.parse(p.end + "T05:00:00+09:00")) return "판매 종료";
  if (p.start && now < Date.parse(p.start + "T00:00:00+09:00"))
    return "판매 예정";
  return p.start && p.end ? "판매 중" : "기간 미확인";
}
export function parseFile(raw, file) {
  check(
    new TextEncoder().encode(raw).length <= 256 * 1024,
    "파일은 256KB 이하여야 합니다.",
  );
  let b;
  try {
    b = JSON.parse(raw.replace(/^\uFEFF/, ""));
  } catch {
    throw Error("JSON 문법을 확인하세요.");
  }
  check(
    (fields(b, "schema batch offers") || fields(b,"schema batch tabName offers")) && b.schema === "nikke-web-1",
    "웹 키트 형식(schema, batch, offers)을 확인하세요.",
  );
  check(
    b.tabName === undefined || (label(b.tabName) && !b.tabName.includes("\n")),
    "탭 이름은 줄바꿈 없이 1~120자로 입력하세요.",
  );
  check(
    id(b.batch) &&
      /^\d{8}-[a-z0-9]/.test(b.batch) &&
      date(b.batch.slice(0, 8).replace(/(....)(..)(..)/, "$1-$2-$3")),
    "회차 ID는 YYYYMMDD-영문소문자 형식입니다.",
  );
  check(b.batch !== "20990101-demo", "키트 예시는 등록할 수 없습니다.");
  check(
    file === b.batch + ".json",
    "파일 이름을 " + b.batch + ".json 으로 맞춰 주세요.",
  );
  check(
    Array.isArray(b.offers) && integer(b.offers.length, 20),
    "한 파일에는 상품 1~20개를 넣으세요.",
  );
  return b;
}
export function grantQuantity(id, n) {
  if (id === "high_quality_access") return n + "개";
  if (id === "selection_recruit_ticket") return n + "장";
  return String(n);
}
function makeRow(d, p, view, focus) {
  const count = Object.fromEntries(
    p.grants.map((g) => [g.resource_id, g.quantity]),
  );
  const parts = [],
    source = [];
  for (const active of [true, false]) {
    const gs = p.grants.filter((g) => focus.includes(g.resource_id) === active);
    const terms = gs.map((g) => ["*", d.legacy[g.resource_id], g.quantity]);
    parts.push(
      terms.length ? ["*", terms.reduce((a, b) => ["+", a, b]), "E6"] : 0,
    );
    source.push(
      terms.length
        ? "(" +
            gs
              .map((g) => d.legacy[g.resource_id] + " × " + g.quantity)
              .join(" + ") +
            ") × E6"
        : "0",
    );
  }
  const row = {
    id: "web:" + view + ":" + p.batch + ":" + p.family,
    batch: p.batch,
    family: p.family,
    version: p.version,
    event: p.event,
    tabName: p.tabName ?? p.event,
    name: p.name,
    price: p.price,
    limit: p.limit,
    start: p.start,
    end: p.end,
    refs: [],
    parts,
    source,
    desc: p.grants
      .map(
        (g) => d.labels[g.resource_id] + " × " + grantQuantity(g.resource_id, g.quantity),
      )
      .join(" / "),
  };
  if (["전체", "픽업", "뽑기"].includes(view))
    row.counts = ["free_jewel", "regular_ticket", "advanced_ticket"].map(
      (k) => count[k] || 0,
    );
  return row;
}
export function preview(d, raw, file) {
  const b = parseFile(raw, file),
    past = d.history;
  check(
    !past.some((p) => p.batch === b.batch),
    "이미 등록된 회차입니다. 기존 파일과 판매 기간을 확인하세요.",
  );
  const values = derive(d, defaults(d)),
    seen = new Set();
  return b.offers.map((item, i) => {
    const require = (ok, msg) => check(ok, i + 1 + "번 상품 · " + msg);
    require(fields(
      item,
      "family version name event type currency price limit start end grants",
    ), "필드가 누락되었거나 추가되었습니다. 키트 예시와 대조하세요.");
    const p = { ...item, batch: b.batch, ...(b.tabName ? {tabName:b.tabName}: {}) };
    require(id(p.family) &&
      typeof p.version === "string" &&
      /^v[1-9]\d{0,4}$/.test(p.version), "family 또는 version을 확인하세요.");
    require(!seen.has(p.family), "회차 내 상품 ID가 중복되었습니다.");
    seen.add(p.family);
    require(label(p.name) && label(p.event), "상품명과 행사명을 확인하세요.");
    require(p.type === "fixed" &&
      p.currency === "KRW", "원화 고정 구성 상품만 지원합니다.");
    require(integer(p.price, 100000000) &&
      integer(
        p.limit,
        300,
      ), "가격은 양의 정수, 구매 한도는 1~300이어야 합니다.");
    require([p.start, p.end].every((x) => x === null || date(x)) &&
      (!p.start ||
        !p.end ||
        p.start <=
          p.end), "기간은 YYYY-MM-DD 또는 null이며 종료일이 시작일보다 빠를 수 없습니다.");
    require(Array.isArray(p.grants) &&
      integer(p.grants.length, 20), "구성품은 1~20개입니다.");
    const ids = new Set();
    for (const g of p.grants) {
      require(fields(g, "resource_id quantity") &&
        typeof g.resource_id === "string" &&
        Object.hasOwn(d.legacy, g.resource_id) &&
        Object.hasOwn(
          d.labels,
          g.resource_id,
        ), "지원하지 않는 재화 또는 구성 형식입니다.");
      require(integer(g.quantity, 100000000) &&
        !ids.has(g.resource_id), g.resource_id +
        " 수량이나 중복을 확인하세요.");
      ids.add(g.resource_id);
    }
    const sig = signature(p);
    require(!seen.has("sig:" + sig), "동일한 상품이 이 파일에 두 번 있습니다.");
    seen.add("sig:" + sig);
    const family = past.filter((q) => q.family === p.family);
    const same = family.find((q) => q.version === p.version);
    require(!same ||
      signature(same) ===
        sig, "기존 버전과 상품명·가격·한도·구성이 다릅니다. 변경이 맞으면 새 버전을 사용하세요.");
    const duplicate = past.find(
      (q) =>
        signature(q) === sig &&
        q.start === p.start &&
        q.end === p.end &&
        norm(q.event) === norm(p.event),
    );
    require(!duplicate, "동일 상품·행사·기간이 이미 등록됐습니다. 재판매라면 실제 회차와 행사 구분을 확인하세요.");
    const related = d.views.전체.filter(
      (q) => !q.batch && norm(q.name) === norm(p.name),
    );
    const note = same
      ? "재판매 후보"
      : family.length
        ? "새 버전"
        : related.length
          ? "시트에 동명 상품 있음"
          : past.some((q) => norm(q.name) === norm(p.name))
            ? "기존 회차에 동명 상품 있음"
            : "신규";
    const rows = {};
    for (const [view, focus] of Object.entries(groups)) {
      if (view !== "전체" && !focus.some((k) => ids.has(k))) continue;
      const row = makeRow(d, p, view, focus);
      const result = calculate(row, values, {}, {}, view);
      require(Number.isFinite(result.rate) &&
        Number.isFinite(result.total), "환산 금액을 계산할 수 없습니다.");
      rows[view] = row;
    }
    return { offer: p, rows, note, related: related.map((q) => q.row) };
  });
}
export function applyBatch(d, plan) {
  for (const { offer, rows } of plan) {
    d.history.push(offer);
    for (const [view, row] of Object.entries(rows)) d.views[view].push(row);
  }
}
