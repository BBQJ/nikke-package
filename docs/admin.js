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
  add(el, "summary", id + " · " + items.length + "종");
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
$("#checked").onchange = (e) => ($("#publish").hidden = !e.target.checked);
let seq = 0;
$("#file").onchange = async (e) => {
  const token = ++seq;
  $("#preview").replaceChildren();
  $("#checked").checked = false;
  $("#approve").hidden = $("#publish").hidden = true;
  $("#message").textContent = "";
  const file = e.target.files[0];
  if (!file) return;
  try {
    if (file.size > 262144) throw Error("파일은 256KB 이하여야 합니다.");
    const raw = await file.text();
    if (token !== seq) return;
    const plan = preview(d, raw, file.name);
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
    $("#approve").hidden = false;
  } catch (err) {
    $("#message").textContent = err.message;
    $("#message").className = "warn";
  }
};
