import { period } from "./register.js";
import { calculate } from "./math.js";
import { d, state, values, save, $, text, fmt, money } from "./store.js";
const pct = (x) => fmt(x * 100) + "%",
  modal = $("dialog"),
  form = $("#form"),
  v = values();
let view = "전체",
  only = false;
const rows = () => d.views[view],
  num = (p) => state.qty[p.id] || 0,
  calc = (p) => calculate(p, v, d.slots, state.picks, view);
const selected = () => rows().filter(num);
const origin = (p) => (p.batch ? p.batch + " · " + period(p) : p.row + "행");
function hidden(p) {
  return p.batch ? ["판매 예정", "판매 종료"].includes(period(p)) : p.hidden;
}
const warning = (p) => view === "전체" && [342, 343, 350, 351].includes(p.row);
function summary() {
  let count = 0,
    cost = 0,
    total = 0,
    pulls = 0,
    focus = 0;
  for (const p of selected()) {
    const q = num(p),
      c = calc(p);
    count += q;
    cost += p.price * q;
    total += c.total * q;
    pulls += c.pulls * q;
    focus += c.main * q;
  }
  return `<strong>${view} · ${count}개 · ${money(cost)}</strong><span class="sub">전체 효율 ${cost ? pct(total / cost) : "—"}　${view === "전체" ? "모집 " + fmt(pulls) + "회" : view + " " + (cost ? pct(focus / cost) : "—")}</span>`;
}
function render() {
  const data = rows();
  $("#info").textContent =
    "시트 " +
    d.date +
    " · 종합 " +
    d.views.전체.length +
    "건 · 웹 추가 " +
    d.views.전체.filter((p) => p.batch).length +
    "건";
  $("#tabs").innerHTML = Object.keys(d.views)
    .map(
      (k) =>
        `<button class="${k === view ? "active" : ""}" aria-pressed="${k === view}">${k}</button>`,
    )
    .join("");
  $("#only").className = only ? "active" : "";
  $("#only").setAttribute("aria-pressed", only);
  const clean = (s) => s.toLowerCase().replace(/\s/g, "");
  const query = clean($("#search").value);
  const list = data
    .filter(
      (p) =>
        (only ? num(p) : !hidden(p) || $("#hidden").checked || query) &&
        (clean((p.batch ?? p.row) + p.name + p.desc + (p.event ?? "")).includes(
          query,
        ) ||
          p.refs.some((r) => String(r) === query)),
    )
    .map((p) => ({ p, ...calc(p) }));
  const order = $("#sort").selectedIndex;
  list.sort(
    (a, b) =>
      [
        (view === "전체"
          ? (b.p.batch ?? "").localeCompare(a.p.batch ?? "")
          : 0) || b.rate - a.rate,
        a.p.price - b.p.price,
        b.p.price - a.p.price,
        (a.p.row ?? Infinity) - (b.p.row ?? Infinity),
      ][order],
  );
  $("#count").textContent =
    view + " " + list.length + " / " + data.length + "건";
  $("#metric").textContent = view + " 효율";
  $("#list").innerHTML =
    list
      .map(({ p, rate, pulls }, i) => {
        const q = num(p);
        return `<article class="line row ${q ? "chosen" : ""}" data-id="${p.id}" data-row="${p.row ?? ""}">
 <button class="name" data-action="detail"><span class="rank">${String(i + 1).padStart(2, "0")}</span><span>${text(p.name)} ›<span class="sub">${p.hidden ? "시트 숨김 · " : ""}${origin(p)}${pulls === null ? "" : " · " + (view === "픽업" ? "픽업" : "모집") + " " + fmt(pulls) + "회"}${warning(p) ? " · ⚠ 수량 차이" : ""}</span></span></button>
 <span>${money(p.price)}</span><span class="rate" style="--w:${Math.min(rate * 100, 100)}%">${pct(rate)}</span>
 <div class="qty"><button aria-label="${origin(p)} 감소" data-action="minus" ${q ? "" : "disabled"}>−</button>${q}<button aria-label="${origin(p)} 추가" data-action="plus" ${q >= (p.limit ?? 300) ? "disabled" : ""}>+</button></div></article>`;
      })
      .join("") || "<p>조건에 맞는 상품이 없습니다.</p>";
  $("#total").innerHTML = summary();
}
function open(title, body) {
  form.innerHTML =
    '<div class="pair sticky"><h2>' +
    text(title) +
    '</h2><button type="button" id="close">닫기</button></div>' +
    body;
  $("#close").onclick = () => modal.close();
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
const pair = (a, b) =>
  '<div class="pair"><span>' + a + "</span><span>" + b + "</span></div>";
function detail(p) {
  const c = calc(p),
    keys = new Set();
  function walk(x) {
    if (Array.isArray(x)) {
      if (x[0] === "pick") keys.add(x[1]);
      else x.slice(1).forEach(walk);
    }
  }
  p.parts.forEach(walk);
  const options = Array.from(keys)
    .map((k, i) => {
      const slot = d.slots[k];
      return (
        "<label>" +
        text(k) +
        '<select data-slot="' +
        i +
        '">' +
        slot.options
          .map(
            ([name], j) =>
              "<option " +
              ((state.picks[k] ?? slot.index) === j ? "selected" : "") +
              ">" +
              text(name) +
              "</option>",
          )
          .join("") +
        "</select></label>"
      );
    })
    .join("");
  const cols = ["JK", "KL", "KL", "FG", "GH", "HI"][
    Object.keys(d.views).indexOf(view)
  ];
  open(
    p.name,
    `<p>${p.batch ? text(p.event) + " · " + origin(p) + " · " + p.version : (view === "전체" ? "패키지효율" : view === "픽업" || view === "뽑기" ? view + "효율" : view) + " " + p.row + "행"} ${p.refs.length ? "· 연결 " + p.refs.join(", ") + "행" : ""} ${p.batch ? "" : p.hidden ? "· 시트 숨김" : "· 시트 표시"}</p>
 <div class="description">${text(p.desc)}</div>
 ${warning(p) ? '<p class="warn">설명과 가치 계산의 일반티켓보다 모집 횟수에 사용된 N열 수량이 5장 적습니다. 두 계산을 각각 유지했습니다.</p>' : ""}
 ${options ? "<p>선택은 같은 원본 셀을 참조하는 상품에 함께 적용됩니다.</p>" + options : ""}
 ${pair("가격", money(p.price))}${pair("전체 가치", money(c.total) + " · " + pct(c.total / p.price))}
 ${view === "전체" ? "" : pair(view + " 가치", money(c.main) + " · " + pct(c.rate))}
 ${c.pulls === null ? "" : pair("모집 환산", fmt(c.pulls) + "회" + (c.pulls ? " · 회당 " + money(p.price / c.pulls) : ""))}
 <p>${p.batch ? (p.start ?? "시작 미확인") + " ~ " + (p.end ? p.end + " 05시 (한국)" : "종료 미확인") : "판매 기간 미확인"} · 구매 한도 ${p.limit ? p.limit + "회" : "미확인"}</p>
 <label>계획 수량 (0~${p.limit ?? 300})<input id="quantity" type="number" min="0" max="${p.limit ?? 300}" step="1" value="${num(p)}" required></label><button class="primary">수량 적용</button>
 <details><summary>계산 근거</summary>${p.source.map((s, i) => "<p>" + (p.batch ? (i ? "기타 가치" : view === "전체" ? "모집 재화" : view) : cols[i] + p.row) + " · " + money(i ? c.rest : c.main) + "</p><code>" + text(s || "0") + "</code>").join("")}
 ${p.counts ? "<p>모집 계산용 수량 · 쥬얼 " + p.counts[0] + " / 일반 " + p.counts[1] + " / 고급 " + p.counts[2] + "</p>" : ""}
 <a href="values.html">재화 가치 기준 보기</a></details>`,
  );
  form.querySelectorAll("select").forEach(
    (select, i) =>
      (select.onchange = () => {
        const quantity = $("#quantity").value;
        state.picks[Array.from(keys)[i]] = select.selectedIndex;
        save();
        render();
        detail(p);
        $("#quantity").value = quantity;
      }),
  );
  form.onsubmit = (e) => {
    e.preventDefault();
    state.qty[p.id] = $("#quantity").valueAsNumber;
    save();
    render();
    modal.close();
  };
}
$("#list").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const p = rows().find((p) => p.id === b.closest("article").dataset.id),
    op = b.dataset.action;
  if (op === "detail") return detail(p);
  state.qty[p.id] = Math.min(
    p.limit ?? 300,
    Math.max(0, num(p) + (op === "plus" ? 1 : -1)),
  );
  save();
  render();
};
$("#tabs").onclick = (e) => {
  if (e.target.tagName === "BUTTON") {
    view = e.target.textContent;
    only = false;
    render();
  }
};
$("#search").oninput = $("#hidden").onchange = $("#sort").onchange = render;
$("#only").onclick = () => {
  only = !only;
  render();
};
$("#cart").onclick = () => {
  open(
    view + " 구매 계획",
    selected()
      .map((p) =>
        pair(
          text(p.name) + " (" + origin(p) + ") × " + num(p),
          money(num(p) * p.price),
        ),
      )
      .join("") +
      "<hr>" +
      summary() +
      '<p>각 탭의 계획은 독립적입니다. 이 탭에서 선택한 숨김 상품도 합산합니다.</p><button type="button" id="clear">이 탭 비우기</button>',
  );
  $("#clear").onclick = () => {
    if (confirm(view + " 탭의 구매 계획을 비울까요?")) {
      for (const p of rows()) delete state.qty[p.id];
      only = false;
      save();
      render();
      modal.close();
    }
  };
};
render();

if (d.views.전체.some((p) => p.batch)) {
  let last = "";
  setInterval(() => {
    const now = d.views.전체
      .filter((p) => p.batch)
      .map((p) => period(p))
      .join();
    if (now !== last) {
      last = now;
      render();
    }
  }, 30000);
}
