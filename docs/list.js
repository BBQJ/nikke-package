import { purposeLabels } from "./purpose.js";
import {
  batchOf,
  purchaseKey,
  familyOf,
  christmas,
  contents,
  inGroup,
  isPinned,
  visible,
  tier,
} from "./collections.js";
import { text, fmt, money, $, state } from "./store.js";
const sign = (plus) =>
  `<svg class="sign" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8H14${plus ? "M8 2V14" : ""}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const clean = (s) => s.toLowerCase().replace(/\s/g, "");
const percent = (x) => fmt(x * 100) + "%";
const tone = (s) =>
  s.includes("쥬얼")
    ? "gem"
    : s.includes("고급티켓")
      ? "gold"
      : s.includes("일반티켓")
        ? "blue"
        : s.includes("코어더스트")
          ? "core"
          : "";
const format = (n) => (/^\d+$/.test(n) ? fmt(Number(n)) : text(n));
const chips = (items) =>
  items
    .map(
      ([name, n]) =>
        `<span class="item ${tone(name)}">${text(name)}${n ? " <strong>" + format(n) + "</strong>" : ""}</span>`,
    )
    .join("");
const pin =
  '<span class="fixed-pin" title="판매 중 · 상단 고정"><svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 2h10v2l-1 1v6l3 3v2h-6v5l-1 2-1-2v-5H5v-2l3-3V5L7 4z" transform="rotate(35 12 12)"/></svg>고정</span> ';
const compareSets = new Map();
export let group = "all";
let previousTabs;
export function changeGroup(key) {
  group = key;
}
export function forgetComparison(id) {
  for (const [tab, picks] of compareSets) {
    for (const p of picks) if (purchaseKey(p, tab) === id) picks.delete(p);
  }
}
export function toggleCompare(view, p) {
  const picks = compareSets.get(view);
  if (picks.has(p)) picks.delete(p);
  else if (picks.size < 3) picks.add(p);
}
export function compare(view, d, calc, open, render, quick = false) {
  const picks = quick
    ? new Set(
        [1, 2, 3].map((i) =>
          d.views[view].find(
            (p) =>
              batchOf(p, view) === christmas &&
              familyOf(p, view) === "first-xmas-" + i,
          ),
        ),
      )
    : compareSets.get(view);
  if (!picks?.size) return;
  const products = [...picks];
  const results = products.map(calc);
  const items = products.map((p) => contents(d, p, view));
  const names = new Set(items.flat().map(([k]) => k));
  const tr = (title, values, cls = "") =>
    '<tr class="' +
    cls +
    '"><th scope="row">' +
    text(title) +
    "</th>" +
    values.map((x) => "<td>" + x + "</td>").join("") +
    "</tr>";
  const data = [
    tr(
      view + " 효율",
      results.map(
        (c) => `<span class="score ${tier(c.rate)}">${percent(c.rate)}</span>`,
      ),
      "best",
    ),
    tr(
      "가격",
      products.map((p) => money(p.price)),
    ),
    tr(
      "전체 가치",
      results.map((c) => money(c.total)),
    ),
    ...(results[0].pulls === null
      ? []
      : [
          tr(
            "모집 환산",
            results.map((c) => fmt(c.pulls) + "회"),
          ),
          tr(
            "1회당",
            results.map((c, i) =>
              c.pulls ? money(products[i].price / c.pulls) : "—",
            ),
          ),
        ]),
    ...Array.from(names, (k) =>
      tr(
        k,
        items.map(
          (a) =>
            a
              .filter(([name]) => name === k)
              .map(([, n]) => (n ? format(n) : "포함"))
              .join(" + ") || "—",
        ),
      ),
    ),
  ];
  open(
    "패키지 비교",
    `<p>상품 1개 기준 · ${view} 탭 · 최대 3종</p>
 <table class="matrix"><thead><tr><th>상품</th>${products.map((p) => '<th scope="col">' + text(p.name.split("\n- ")[0]) + '<span class="sub">' + text(p.batch ?? (p.fromMain ? "종합 " : "") + p.row + "행") + "</span></th>").join("")}</tr></thead><tbody>${data.join("")}</tbody></table>
 <p>구성은 상품 설명 기준입니다. ‘포함’은 수량 표기가 없는 항목입니다.</p>
 <button type="button" id="clearCompare">${quick ? "목록으로" : "비교 비우기"}</button>`,
  );
  $("#clearCompare").onclick = () => {
    picks.clear();
    $("dialog").close();
    render();
  };
}
export function renderList({
  tabs,
  now,
  d,
  view,
  only,
  rows,
  calc,
  num,
  origin,
  warning,
}) {
  if (!compareSets.has(view)) compareSets.set(view, new Set());
  const picks = compareSets.get(view);
  const filter = $("#collections");
  const signature = JSON.stringify(tabs);
  if (previousTabs !== signature) {
    previousTabs = signature;
    filter.innerHTML = tabs
      .map(
        ([k, name]) =>
          `<button data-group="${k}">${k === christmas ? '<span aria-hidden="true">❄</span> ' : ""}${text(name)}</button>`,
      )
      .join("");
  }
  if (!$("#completed"))
    filter.firstElementChild.insertAdjacentHTML(
      "afterend",
      '<button type="button" id="completed"></button>',
    );
  $("#completed").hidden = !state.completed.length;
  $("#completed").textContent = "구매 완료 " + state.completed.length;
  for (const b of filter.querySelectorAll("[data-group]"))
    b.setAttribute("aria-pressed", b.dataset.group === group);
  $("#info").textContent =
    group === christmas
      ? "퍼스트 크리스마스 3종 + 같은 회차 9종"
      : group === "all"
        ? "시트 " + d.date + " 기준 · 판매 여부는 게임에서 확인하세요."
        : filter.querySelector("[aria-pressed=true]").textContent +
          " · " +
          view +
          " 효율";
  const includeHidden = $("#hidden").checked;

  const eligible = (p, k) =>
    visible(p, includeHidden, now) && inGroup(p, k, group);
  $("#tabs").innerHTML = Object.entries(d.views)
    .map(([k, products]) => {
      const exists = k === "전체" || products.some((p) => eligible(p, k));
      const hint = k === "전체" ? "전체 재화" : purposeLabels[k];
      return `<button class="${k === view ? "active" : ""}" aria-pressed="${k === view}" title="${exists ? hint : hint + " 해당 상품 없음"}" ${exists ? "" : "disabled"}>${k}</button>`;
    })
    .join("");
  $("#only").className = only ? "active" : "";
  $("#only").setAttribute("aria-pressed", only);
  $("#compare").textContent = "비교" + (picks.size ? " " + picks.size : "");
  $("#compare").disabled = !picks.size;
  const query = clean($("#search").value);
  const order = $("#sort").selectedIndex;
  const minimum = Number(
    $("#thresholds [aria-pressed=true]")?.dataset.min ?? 0,
  );

  const done = new Set(state.completed);
  const list = rows()
    .filter(
      (p) =>
        !done.has(purchaseKey(p, view)) &&
        eligible(p, view) &&
        (!only || num(p)),
    )
    .map((p) => ({
      p,
      items: contents(d, p, view),
      pinned: isPinned(p, now),
      ...calc(p),
    }))
    .filter(({ rate }) => !minimum || rate >= minimum)
    .filter(
      ({ p, items }) =>
        !query ||
        clean(
          (p.batch ?? p.row) +
            p.name +
            p.desc +
            (p.event ?? "") +
            items.flat().join(""),
        ).includes(query) ||
        p.refs.some((r) => String(r) === query),
    );
  list.sort((a, b) => {
    const priority = Number(b.pinned) - Number(a.pinned);
    if (priority) return priority;
    if (order === 0 && view === "전체") {
      const rank = (p) =>
        p.batch ? "2" + p.batch : batchOf(p, view) === christmas ? "1" : "0";
      const n = rank(b.p).localeCompare(rank(a.p));
      if (n) return n;
    }
    if (order === 1) return a.p.price - b.p.price;
    if (order === 2) return b.p.price - a.p.price;
    if (order === 3) return (a.p.row ?? Infinity) - (b.p.row ?? Infinity);
    return b.rate - a.rate;
  });
  $("#count").textContent = list.length + "종";
  $("#metric").textContent = view + " 효율";
  $("#trio").hidden =
    group !== christmas ||
    ![1, 2, 3].every((i) =>
      list.some(({ p }) => familyOf(p, view) === "first-xmas-" + i),
    ) ||
    !["전체", "픽업", "뽑기"].includes(view) ||
    only ||
    Boolean(minimum) ||
    Boolean(query);
  $("#metric").hidden = !$("#trio").hidden;
  $("#list").innerHTML =
    list
      .map(({ p, items, rate, pinned }) => {
        const q = num(p),
          pick = picks.has(p);
        const diff = warning(p);
        const status = [
          p.hidden ? "시트 숨김" : "",
          !pinned && (p.batch || p.end) ? origin(p).split(" · ").at(-1) : "",
          diff ? `⚠ 일반티켓 ${diff.gap}장 차이` : "",
          view === "뽑기" && p.name === "미션 패스"
            ? p.fromMain
              ? "하이퀄리티"
              : "SSR몰드"
            : "",
        ]
          .filter(Boolean)
          .join(" · ");
        return `<article class="row ${tier(rate)}${q ? " chosen" : ""}" data-id="${p.id}" data-row="${p.row ?? ""}">
 <button class="name" data-action="detail"><span class="title">${pinned ? pin : ""}${status ? `<em>${text(status)}</em> ` : ""}${text(p.name.split("\n- ")[0])}<span aria-hidden="true"> ›</span></span>
 <span class="rate">${percent(rate)}</span>
 <span class="items">${chips(items) || "상세 구성 보기"}</span>
</button>
 <div class="controls"><span class="price">${money(p.price)}</span><button class="pick" data-action="compare" aria-label="${origin(p)} 비교" aria-pressed="${pick}" ${!pick && picks.size >= 3 ? "disabled" : ""}>${pick ? "✓" : sign(true)} 비교</button>
 <div class="qty"><button aria-label="${origin(p)} 감소" data-action="minus" ${q ? "" : "disabled"}>${sign(false)}</button><span>${q}</span><button aria-label="${origin(p)} 추가" data-action="plus" ${q >= (p.limit ?? 300) ? "disabled" : ""}>${sign(true)}</button></div></div></article>`;
      })
      .join("") ||
    '<p class="empty">조건에 맞는 상품이 없습니다. 필터와 숨김·종료 포함 설정을 확인하세요.</p>';
}
