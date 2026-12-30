import { ticketDifference } from "./purpose.js";
import { christmas, groups, initialGroup, purchaseKey } from "./collections.js";
import {
  renderList,
  compare,
  forgetComparison,
  toggleCompare,
  changeGroup,
  group,
} from "./list.js";
import { period } from "./register.js";
import { calculate } from "./math.js";
import { d, state, values, save, $, text, fmt, money } from "./store.js";
const pct = (x) => fmt(x * 100) + "%",
  modal = $("dialog"),
  form = $("#form"),
  v = values();
const url = new URL(location.href);
const requested = url.searchParams.get("group");
const first = initialGroup(d, requested);
if (
  requested &&
  requested !== first &&
  !(requested === "christmas" && first === christmas)
)
  selectGroup(first);
else changeGroup(first);
let view = "전체",
  only = false;
const rows = () => d.views[view],
  num = (p) => state.qty[p.id] || 0,
  calc = (p) => calculate(p, v, d.slots, state.picks, view);
const completed = new Set(state.completed);
const selected = () =>
  rows().filter((p) => num(p) && !completed.has(purchaseKey(p, view)));
function setCompleted(id, done) {
  if (done) {
    completed.add(id);
    forgetComparison(id);
  } else completed.delete(id);
  state.completed = [...completed];
  save();
  render();
}
function showCompleted() {
  const byId = new Map();
  for (const [tab, products] of Object.entries(d.views)) {
    for (const p of products) {
      const id = purchaseKey(p, tab);
      if (completed.has(id) && !byId.has(id)) byId.set(id, { p, tab });
    }
  }
  const ids = [...completed].reverse();
  open(
    "구매 완료",
    "<p>복원하면 목록과 구매 계획에 다시 포함됩니다. 현재 필터에 따라 목록에서 보이지 않을 수 있습니다.</p>" +
      ids
        .map((id, i) => {
          const { p, tab } = byId.get(id);
          return pair(
            text(p.name) +
              '<span class="sub">' +
              text(tab + " · " + origin(p)) +
              " · " +
              money(p.price) +
              "</span>",
            '<button type="button" data-restore="' + i + '">복원</button>',
          );
        })
        .join(""),
  );
  for (const b of form.querySelectorAll("[data-restore]"))
    b.onclick = () => {
      setCompleted(ids[b.dataset.restore], false);
      if (completed.size) showCompleted();
      else modal.close();
    };
}

const origin = (p) =>
  p.batch
    ? p.batch + " · " + period(p)
    : (p.fromMain ? "종합 " : "") +
      p.row +
      "행" +
      (p.end ? " · " + period(p) : "");
const warning = (p) => ticketDifference(p, view);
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
  const now = Date.now(),
    tabs = groups(d, $("#hidden").checked, now);
  const expired = !tabs.some(([id]) => id === group);
  if (expired) {
    selectGroup(initialGroup(d, null, now));
    view = "전체";
    only = false;
  }
  renderList({ tabs, now, d, view, only, rows, calc, num, origin, warning });
  if (expired)
    $("#collections [aria-pressed=true]").scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  $("#total").innerHTML = summary();
}
function selectGroup(key) {
  changeGroup(key);
  url.searchParams.set("group", key === christmas ? "christmas" : key);
  history.replaceState(null, "", url);
}
$("#collections").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id === "completed") return showCompleted();
  selectGroup(b.dataset.group);
  only = false;
  view = "전체";
  $("#search").value = "";

  render();
  b.scrollIntoView({ block: "nearest", inline: "nearest" });
};
$("#trio").onclick = () => compare(view, d, calc, open, render, true);
$("#compare").onclick = () => compare(view, d, calc, open, render);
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
  const diff = warning(p);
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
    `<p>${p.batch ? text(p.event) + " · " + origin(p) + " · " + p.version : p.fromMain ? "패키지효율 " + p.row + "행에서 계산 · " + view : (view === "전체" ? "패키지효율" : view === "픽업" || view === "뽑기" ? view + "효율" : view) + " " + p.row + "행"} ${p.refs.length ? "· 연결 " + p.refs.join(", ") + "행" : ""} ${p.batch ? "" : p.hidden ? "· 시트 숨김" : "· 시트 표시"}</p>
 <div class="description">${text(p.desc)}</div>
 ${diff ? `<p class="warn">일반티켓 수량이 원본에서 다릅니다. 설명과 효율 계산(J${p.row})에는 ${diff.used}장, 모집 횟수와 1회당 가격(N${p.row})에는 ${diff.counted}장을 사용합니다. 실제 지급량은 미확인입니다.</p>` : ""}
 ${options ? "<p>선택은 같은 원본 셀을 참조하는 상품에 함께 적용됩니다.</p>" + options : ""}
 ${pair("가격", money(p.price))}${pair("전체 가치", money(c.total) + " · " + pct(c.total / p.price))}
 ${view === "전체" ? "" : pair(view + " 가치", money(c.main) + " · " + pct(c.rate))}
 ${c.pulls === null ? "" : pair("모집 환산", fmt(c.pulls) + "회" + (c.pulls ? " · 회당 " + money(p.price / c.pulls) : ""))}
 <p>${p.batch ? (p.start ?? "시작 미확인") + " ~ " + (p.end ? p.end + " 05시 (한국)" : "종료 미확인") : "판매 기간 미확인"} · 구매 한도 ${p.limit ? p.limit + "회" : "미확인"}</p>
 <label>계획 수량 (0~${p.limit ?? 300})<input id="quantity" type="number" min="0" max="${p.limit ?? 300}" step="1" value="${num(p)}" required></label><div class="actions"><button class="primary">수량 적용</button><button type="button" id="complete">✓ 구매 완료로 숨기기</button></div>
 <p>${p.batch || p.limit ? "이 판매 회차의 연결된 탭에서" : "이 항목과 종합표에서 파생된 연결 항목의"} 목록과 계획 합계에서 제외됩니다. 상단 ‘구매 완료’에서 복원할 수 있습니다.</p>
 <details><summary>계산 근거</summary>${p.source.map((s, i) => "<p>" + (p.batch || p.fromMain ? (i ? "기타 가치" : view === "전체" ? "모집 재화" : view) : cols[i] + p.row) + " · " + money(i ? c.rest : c.main) + "</p><code>" + text(s || "0") + "</code>").join("")}
 ${p.counts ? "<p>모집 계산용 수량 · 쥬얼 " + p.counts[0] + " / 일반 " + p.counts[1] + " / 고급 " + p.counts[2] + "</p>" : ""}
 <a href="values.html">재화 가치 기준 보기</a></details>`,
  );
  $("#complete").onclick = () => {
    setCompleted(purchaseKey(p, view), true);
    modal.close();
    $("#collections").scrollLeft = 0;
  };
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
  if (op === "compare") {
    toggleCompare(view, p);
    render();
    return;
  }
  state.qty[p.id] = Math.min(
    p.limit ?? 300,
    Math.max(0, num(p) + (op === "plus" ? 1 : -1)),
  );
  save();
  render();
};
$("#tabs").onclick = (e) => {
  if (e.target.tagName === "BUTTON" && !e.target.disabled) {
    view = e.target.textContent;
    only = false;
    render();
  }
};
$("#sort").onchange = render;
$("#hidden").onchange = () => {
  render();
  if ($("#tabs .active:disabled")) {
    view = "전체";
    render();
  }
};
$("#search").oninput = () => {
  if ($("#search").value.trim() && url.searchParams.get("group") !== "all") {
    selectGroup("all");
    $("#collections").scrollLeft = 0;
  }
  render();
};
$("#thresholds").onclick = (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  for (const b of $("#thresholds").children)
    b.setAttribute(
      "aria-pressed",
      b === button && b.getAttribute("aria-pressed") !== "true",
    );
  render();
};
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
      '<p>각 탭의 계획은 독립적입니다. 시트 숨김 상품도 합산하며 구매 완료 상품은 제외합니다.</p><button type="button" id="clear">이 탭 비우기</button>' +
      (completed.size
        ? '<button type="button" id="manage">구매 완료 관리</button>'
        : ""),
  );
  if ($("#manage")) $("#manage").onclick = showCompleted;
  $("#clear").onclick = () => {
    if (confirm(view + " 탭의 구매 계획을 비울까요?")) {
      for (const p of selected()) delete state.qty[p.id];
      only = false;
      save();
      render();
      modal.close();
    }
  };
};
render();
const active = $("#collections [aria-pressed=true]");
if (active.offsetLeft + active.offsetWidth > $("#collections").clientWidth)
  active.scrollIntoView({ block: "nearest", inline: "center" });
if (d.views.전체.some((p) => p.batch || p.end)) {
  let last = "";
  setInterval(() => {
    const now = d.views.전체
      .filter((p) => p.batch || p.end)
      .map((p) => period(p))
      .join();
    if (now !== last) {
      last = now;
      render();
    }
  }, 30000);
}
