import { preview, period } from "./register.js";
import { calculate, defaults, derive } from "./math.js";
const $ = (x) => document.querySelector(x);
const d = await fetch("catalog.json", { cache: "no-store" }).then((r) =>
  r.json(),
);
const v = derive(d, defaults(d));
function add(parent, tag, s) {
  const el = document.createElement(tag);
  el.textContent = s;
  parent.append(el);
  return el;
}
const history = new Map();
for (const p of d.history) {
  if (!history.has(p.batch)) history.set(p.batch, []);
  history.get(p.batch).push(p);
}
$("#info").textContent =
  "종합 " +
  d.views.전체.length +
  "건 · 등록 이력 " +
  history.size +
  "회차 · 원화 고정 구성 전용";
for (const [id, items] of [...history].reverse()) {
  const el = add($("#history"), "details", "");
  add(
    el,
    "summary",
    (items[0].tabName ?? items[0].event) +
      " · " +
      id +
      " · " +
      items.length +
      "종",
  );
  for (const p of items)
    add(
      el,
      "p",
      p.name +
        " · " +
        p.price.toLocaleString("ko-KR") +
        "원 · " +
        p.version +
        " · " +
        period(p),
    );
}
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("#prompt").textContent);
    $("#copy").textContent = "복사 완료";
  } catch {
    $("#copy").textContent = "위 문구를 직접 복사하세요";
  }
};
let batch;
const key = $("#key"),
  publish = $("#publish"),
  checked = $("#checked"),
  result = $("#result");
const login = $("#login"),
  manual = $("#manual");
let watch = 0;
const refresh = () => {
  login.disabled = !checked.checked || !batch || checked.disabled;
  publish.disabled = !checked.checked || !key.value.trim() || !batch;
};
key.oninput = checked.onchange = refresh;
window.addEventListener("pagehide", () => {
  key.value = "";
  refresh();
});
let seq = 0;
$("#file").onchange = async (e) => {
  ++watch;
  manual.hidden = true;
  manual.value = "";
  $("#open").hidden = true;
  const token = ++seq;
  $("#preview").replaceChildren();
  $("#checked").checked = false;
  batch = null;
  key.value = "";
  refresh();
  $("#approve").hidden = true;
  result.textContent = "";
  $("#message").textContent = "";
  const file = e.target.files[0];
  if (!file) return;
  try {
    if (file.size > 262144) throw Error("파일은 256KB 이하여야 합니다.");
    const raw = await file.text();
    if (token !== seq) return;
    const plan = preview(d, raw, file.name);
    const names = new Set(plan.map(({ rows }) => rows.전체.tabName));
    add(
      $("#preview"),
      "h3",
      "표시될 탭 · " + [...names][0] + (names.size > 1 ? " 외" : ""),
    );
    for (const { offer: p, rows, note, related } of plan) {
      const card = add($("#preview"), "div", "");
      card.className = "box";
      add(card, "small", note + " · " + p.version);
      add(card, "h3", p.name);
      add(card, "p", p.event + " · " + p.family);
      add(
        card,
        "b",
        p.price.toLocaleString("ko-KR") + "원 · 최대 " + p.limit + "회",
      );
      add(
        card,
        "p",
        (p.start ?? "미확인") +
          " ~ " +
          (p.end ?? "미확인") +
          " · " +
          period(p) +
          " (한국 시간, 종료일 05시)",
      );
      if (related.length)
        add(
          card,
          "p",
          "시트 동명 후보 " +
            related.join(", ") +
            "행 · 실제 재판매인지 확인하세요.",
        ).className = "warn";
      add(card, "div", rows.전체.desc);
      const results = Object.entries(rows).map(
        ([k, row]) =>
          k + " " + (calculate(row, v, {}, {}, k).rate * 100).toFixed(2) + "%",
      );
      add(card, "p", "기본 단가 기준 · " + results.join(" / "));
    }
    $("#message").textContent =
      file.name + " · " + plan.length + "종 검사 통과";
    $("#message").className = "";
    batch = JSON.parse(raw);
    if (new TextEncoder().encode(JSON.stringify(batch)).length > 64000) {
      batch = null;
      throw Error("전송 한도를 초과했습니다. 상품을 회차별로 나눠 주세요.");
    }
    $("#approve").hidden = false;
  } catch (err) {
    $("#message").textContent = err.message;
    $("#message").className = "warn";
  }
};
const repo = "/repos/BBQJ/nikke-package";
async function github(path, token, body) {
  const r = await fetch("https://api.github.com" + path, {
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(20000),
    headers: {
      "X-GitHub-Api-Version": "2026-03-10",
      Authorization: "Bearer " + token,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  });
  if (!r.ok)
    throw Error(
      r.status === 401
        ? "토큰이 유효하지 않거나 만료됐습니다."
        : "GitHub 요청 거절 (" +
            r.status +
            "). 저장소 선택과 Actions 쓰기 권한을 확인하세요.",
    );
  return r.status === 204 ? {} : r.json();
}
async function monitor(id, token, current = ++watch) {
  if (id)
    $("#run").href = "https://github.com/BBQJ/nikke-package/actions/runs/" + id;
  let deployed = false;
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    if (current !== watch) return;
    if (id && !deployed) {
      const run = await github(repo + "/actions/runs/" + id, token);
      if (run.status !== "completed") {
        result.textContent =
          run.status === "queued"
            ? "배포 대기 중…"
            : "등록 요청 처리 중 · 상품 검사 및 사이트 배포";
        continue;
      }
      if (run.conclusion !== "success")
        throw Error(
          "배포 미완료 · " +
            run.conclusion +
            " · 실행 결과와 저장소의 등록 이력을 먼저 확인하세요.",
        );
      deployed = true;
      result.textContent = "배포 성공 · 공개 사이트 반영 확인 중…";
    }
    const response = await fetch("kit/history.json?check=" + Date.now(), {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) continue;
    const records = await response.json();
    if (current !== watch) return;
    const offers = records.filter((p) => p.batch === batch.batch);
    if (!offers.length) continue;
    if (
      JSON.stringify(offers) !==
      JSON.stringify(
        batch.offers.map((p) => ({
          ...p,
          batch: batch.batch,
          ...(batch.tabName ? { tabName: batch.tabName } : {}),
        })),
      )
    )
      throw Error("같은 회차에 다른 상품이 있습니다. 등록 이력을 확인하세요.");
    result.textContent =
      batch.batch +
      " · " +
      offers.length +
      "종 등록 완료. 계산기와 검수 키트에 반영됐습니다.";
    $("#open").href = "./?group=" + encodeURIComponent(batch.batch);
    $("#open").hidden = false;
    $("#approve").hidden = true;
    $("#info").textContent =
      "새 회차가 등록됐습니다. 새로고침하면 아래 이력과 상품 수가 갱신됩니다.";
    return;
  }
  throw Error(
    "반영 확인이 지연되고 있습니다. 다시 등록하기 전에 배포 결과를 확인하세요.",
  );
}
publish.onclick = async () => {
  if (publish.disabled || !batch) return;
  ++watch;
  login.disabled = true;
  const token = key.value.trim();
  key.value = "";
  publish.disabled =
    key.disabled =
    checked.disabled =
    $("#file").disabled =
      true;
  result.className = "";
  result.textContent = "관리자 권한 확인 중…";
  let sent = false;
  try {
    if (!/^github_pat_[A-Za-z0-9_]+$/.test(token))
      throw Error("전용 fine-grained 토큰을 입력하세요.");
    const user = await github("/user", token);
    if (
      user.id !== 165973951 ||
      !(await github(repo, token)).permissions?.admin
    )
      throw Error("BBQJ 관리자 계정만 등록할 수 있습니다.");
    const raw = JSON.stringify(batch);
    result.textContent = "등록 요청 전송 중…";
    sent = true;
    const { workflow_run_id: id } = await github(
      repo + "/actions/workflows/pages.yml/dispatches",
      token,
      { ref: "main", inputs: { operation: "publish", package_json: raw } },
    );
    result.textContent = "등록 요청 접수 · 자동 배포 대기 중…";
    await monitor(id, token);
  } catch (err) {
    result.className = "warn";
    result.textContent =
      err.constructor === Error
        ? err.message
        : sent
          ? "통신이 중단됐습니다. 중복 요청 전에 배포 결과를 확인하세요."
          : "인증 서버 연결을 확인하세요.";
    if (
      !sent ||
      err.message.startsWith("GitHub 요청 거절") ||
      err.message.startsWith("토큰이 유효")
    ) {
      checked.checked =
        key.disabled =
        checked.disabled =
        $("#file").disabled =
          false;
      refresh();
    }
  }
};

login.onclick = async () => {
  if (login.disabled || !batch) return;
  const current = ++watch;
  const raw = JSON.stringify(batch);
  result.className = "";
  key.value = "";
  refresh();
  manual.hidden = true;
  try {
    const copy = navigator.clipboard.writeText(raw);
    window.open($("#run").href, "_blank", "noopener,noreferrer");
    await copy;
    if (current !== watch) return;
    result.textContent =
      "복사 완료 · GitHub에서 붙여넣고 실행하세요. 창이 열리지 않으면 아래 배포 결과 확인 링크를 누르세요. 이 페이지에서 반영을 확인합니다.";
  } catch {
    if (current !== watch) return;
    manual.hidden = false;
    manual.value = raw;
    manual.select();
    result.textContent =
      "자동 복사를 사용할 수 없습니다. 위 JSON을 직접 복사한 뒤 아래 배포 결과 확인 링크에서 실행하세요.";
  }
  try {
    await monitor(null, null, current);
  } catch (e) {
    if (current === watch)
      result.textContent =
        e.constructor === Error
          ? e.message
          : "배포 확인이 중단됐습니다. GitHub에서 결과를 확인하세요.";
  }
};
