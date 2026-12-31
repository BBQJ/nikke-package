import { grantQuantity, period } from "./register.js";
// 2026년 12월 검수된 원장 행 매핑. 상품명 대신 탭과 원본 행으로 연결한다.
const linked = {
  전체: {
    179: "basic-kit",
    180: "core-collection",
    181: "company-gift",
    182: "masters-custom",
    183: "masters-module",
    184: "advanced-module-plus",
    185: "backup-master",
    186: "select-grow-1",
    187: "select-grow-2",
    417: "first-xmas-1",
    418: "first-xmas-2",
    419: "first-xmas-3",
  },
  픽업: {
    43: "first-xmas-1",
    44: "first-xmas-2",
    45: "first-xmas-3",
    46: "basic-kit",
    47: "core-collection",
    48: "company-gift",
    49: "masters-custom",
    50: "masters-module",
    51: "advanced-module-plus",
    52: "backup-master",
    53: "select-grow-1",
    54: "select-grow-2",
  },
  뽑기: {
    57: "first-xmas-1",
    58: "first-xmas-2",
    59: "first-xmas-3",
    60: "basic-kit",
    61: "core-collection",
    62: "company-gift",
    63: "masters-custom",
    64: "masters-module",
    65: "advanced-module-plus",
    66: "backup-master",
    67: "select-grow-1",
    68: "select-grow-2",
  },
  코더: {
    15: "core-collection",
    18: "backup-master",
    22: "company-gift",
    24: "first-xmas-1",
    25: "select-grow-1",
    26: "select-grow-2",
  },
  스킬칩: {
    11: "select-grow-2",
    14: "select-grow-1",
    23: "first-xmas-2",
    24: "first-xmas-3",
  },
  모듈: {
    14: "advanced-module-plus",
    16: "masters-module",
    19: "first-xmas-2",
    20: "first-xmas-3",
  },
};

export const christmas = "shop-202612-9c511fc7";
// 관리자가 확인한 판매 종료일. 원본 시트의 숨김 여부와 별도로 처리한다.
export const christmasEnd = "2026-12-31";
export function applyLegacyPeriod(d) {
  for (const [view, rows] of Object.entries(d.views)) {
    for (const p of rows)
      if (batchOf(p, view) === christmas) p.end = christmasEnd;
  }
  for (const p of d.history ?? [])
    if (p.batch === christmas) {
      p.end = christmasEnd;
      p.tabName = "크리스마스 패키지";
    }
  return d;
}
export const familyOf = (p, view) =>
  p.fromMain ? null : (p.family ?? linked[view][p.row]);
export const batchOf = (p, view) =>
  p.batch ?? (familyOf(p, view) ? christmas : null);
const recurring = {
  일간: /^\(일일\)|^\(일간\)/,
  주간: /^\(주간\)/,
  월간: /^\(월간\)/,
  신규: /신입지휘관|신규지휘관/,
  복귀: /복귀/,
  팝업: /^\(팝업\)/,
  패스: /패스|PASS/i,
};
export function groups(d, includeHidden = false, now = Date.now()) {
  const available = new Set();
  const batches = new Map();
  for (const p of d.views.전체) {
    if (!p.batch) continue;
    if (!batches.has(p.batch)) batches.set(p.batch, new Set());
    batches.get(p.batch).add(p.tabName ?? p.event);
    if (visible(p, includeHidden, now)) available.add(p.batch);
  }
  const events = [...batches]
    .filter(([id]) => available.has(id))
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([id, set]) => [id, [...set][0] + (set.size > 1 ? " 외" : "")]);
  return [
    ["all", "전체보기"],
    ...events,
    ...(includeHidden || visible({ end: christmasEnd }, false, now)
      ? [[christmas, "크리스마스 패키지"]]
      : []),
    ...Object.keys(recurring).map((k) => [k, k]),
  ];
}
export function inGroup(p, view, key) {
  if (key === "all") return true;
  if (Object.hasOwn(recurring, key)) return recurring[key].test(p.name);
  return batchOf(p, view) === key;
}
export function contents(d, p, view) {
  const batch = batchOf(p, view);
  const offer =
    batch &&
    d.history?.find((q) => q.batch === batch && q.family === familyOf(p, view));
  if (offer)
    return offer.grants.map(({ resource_id: id, quantity: n }) => {
      const name = d.labels[id];
      return id.endsWith("_hour")
        ? [name.replace("1시간", ""), n + "시간"]
        : [name, grantQuantity(id, n)];
    });
  const desc = p.desc || p.name.split("\n- ")[1] || "";
  return desc
    .split(/\s+\/\s+|\n/)
    .filter(Boolean)
    .map((str) => {
      const match = str
        .trim()
        .match(/^(.+?)\s+(?:×\s*)?([\d,.]+(?:K|개|시간|H|장)?)$/i);
      return match ? [match[1], match[2]] : [str, ""];
    });
}

export function visible(p, includeHidden, now = Date.now()) {
  if (includeHidden) return true;
  if (p.hidden) return false;
  return !["판매 예정", "판매 종료"].includes(period(p, now));
}
export function isPinned(p, now = Date.now()) {
  return (
    p.batch === "20270101-new-year" &&
    p.family === "selection-recruit" &&
    period(p, now) === "판매 중"
  );
}
export function tier(rate) {
  return rate >= 1 ? "excellent" : rate >= 0.8 ? "high" : "normal";
}

export function initialGroup(d, requested, now = Date.now()) {
  if (requested === "christmas") requested = christmas;
  if (groups(d, false, now).some(([id]) => id === requested)) return requested;
  let current = null;
  for (const p of d.views.전체) {
    if (!p.batch) continue;
    const date =
      p.start ??
      [p.batch.slice(0, 4), p.batch.slice(4, 6), p.batch.slice(6, 8)].join("-");
    if (now < Date.parse(date + "T00:00:00+09:00")) continue;

    if (!visible(p, false, now)) continue;
    if (
      !current ||
      date > current.date ||
      (date === current.date && p.batch > current.batch)
    )
      current = { date, batch: p.batch };
  }
  return (
    current?.batch ??
    (visible({ end: christmasEnd }, false, now) ? christmas : "all")
  );
}

// 검수된 회차만 탭 사이에서 공유한다. 레거시 행은 동명 상품과 구별한다.
export function purchaseKey(p, view) {
  if (p.fromMain) return p.fromMain;
  const batch = batchOf(p, view);
  return batch ? batch + ":" + familyOf(p, view) : p.id;
}
