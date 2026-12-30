import { calculate, groups, status } from "./math.js";
const $ = (s) => document.querySelector(s),
  modal = $("dialog"),
  form = $("#form");
const data = await fetch("catalog.json", { cache: "no-cache" })
  .then((r) => r.json())
  .catch(() => {
    $("#info").textContent = "데이터를 불러오지 못했습니다. 새로고침해 주세요.";
  });
const { items, resources, date } = data;
const names = Object.fromEntries(resources.map((r) => [r.id, r.name]));
const defaults = {
  won: 5,
  ...Object.fromEntries(resources.map((r) => [r.id, r.value])),
};
const key = "nikke-package:v1";
let state = { values: { ...defaults }, qty: {} },
  view = "전체",
  only = false;
function parse(raw) {
  const { values, qty } = JSON.parse(raw);
  if (!values || !qty) throw Error();
  const next = { values: { ...defaults }, qty: {} };
  for (const k of Object.keys(defaults)) {
    if (!(k in values)) continue;
    const n = values[k];
    if (!Number.isFinite(n) || n < 0 || n > 1e9) throw Error();
    next.values[k] = n;
  }
  for (const p of items) {
    const n = qty[p.id] ?? 0;
    if (!Number.isInteger(n) || n < 0 || n > p.limit) throw Error();
    next.qty[p.id] = n;
  }
  return next;
}
try {
  const s = localStorage.getItem(key);
  if (s) state = parse(s);
} catch {
  alert("기존 설정을 읽을 수 없어 기본값을 사용합니다.");
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    alert("이 브라우저에 저장할 수 없습니다. 설정 파일을 내려받아 주세요.");
  }
  render();
}
const fmt = (n) => n.toLocaleString("ko-KR", { maximumFractionDigits: 2 }),
  money = (n) => fmt(n) + "원",
  pct = (r) => fmt(r * 100) + "%";
const num = (p) => state.qty[p.id] || 0,
  calc = (p, v = view) => calculate(p, state.values, state.values.won, v);
const selected = () => items.filter(num);
const text = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
function summary() {
  let cost = 0,
    value = 0,
    pulls = 0,
    n = 0;
  for (const p of selected()) {
    const c = calc(p, "전체"),
      q = num(p);
    cost += q * p.price;
    value += q * c.value;
    pulls += q * c.pulls;
    n += q;
  }
  return (
    "<strong>" +
    n +
    "개 · " +
    money(cost) +
    '</strong><span class="sub">전체 효율 ' +
    (cost ? pct(value / cost) : "—") +
    "　모집 환산 " +
    fmt(pulls) +
    "회</span>"
  );
}
function render() {
  $("#info").textContent =
    date +
    " 검수 · " +
    items.length +
    "종" +
    (items.every((p) => status(p) === "기간 미확인")
      ? " · 판매 기간 미확인"
      : "");
  $("#tabs").innerHTML = Object.keys(groups)
    .map(
      (v) =>
        '<button class="' +
        (view === v ? "active" : "") +
        '" aria-pressed="' +
        (view === v) +
        '">' +
        v +
        "</button>",
    )
    .join("");
  $("#only").className = only ? "active" : "";
  $("#only").setAttribute("aria-pressed", only);
  const clean = (s) => s.replace(/\s/g, "").toLowerCase();
  const list = items.filter(
    (p) =>
      (!only || num(p)) &&
      (!groups[view] || groups[view].some((id) => id in p.items)) &&
      clean(
        p.name +
          Object.keys(p.items)
            .map((id) => names[id])
            .join(" "),
      ).includes(clean($("#search").value)),
  );
  list.sort(
    (a, b) =>
      [calc(b).rate - calc(a).rate, a.price - b.price, b.price - a.price][
        $("#sort").selectedIndex
      ],
  );
  $("#count").textContent = "상품 " + list.length + "종 · " + view + " 효율";
  $("#metric").textContent = view + " 효율";
  $("#list").innerHTML =
    list
      .map((p, i) => {
        const c = calc(p),
          n = num(p);
        return `<article class="line row ${n ? "chosen" : ""}" data-i="${items.indexOf(p)}">
 <button class="name" data-action="detail"><span class="rank">${String(i + 1).padStart(2, "0")}</span><span>${text(p.name)} ›<span class="sub">${status(p)} · 한도 ${p.limit}회 · ${view === "픽업" ? "픽업" : "모집"} 환산 ${fmt(c.pulls)}회</span></span></button>
 <span>${money(p.price)}</span><span class="rate" style="--w:${Math.min(c.rate * 100, 100)}%">${pct(c.rate)}</span>
 <div class="qty"><button aria-label="${i + 1}번 감소" data-action="minus" ${n ? "" : "disabled"}>−</button>${n}<button aria-label="${i + 1}번 추가" data-action="plus" ${n >= p.limit ? "disabled" : ""}>+</button></div></article>`;
      })
      .join("") || "<p>조건에 맞는 상품이 없습니다.</p>";
  $("#total").innerHTML = summary();
}
function open(title, body) {
  form.innerHTML =
    '<div class="pair sticky"><h2>' +
    title +
    '</h2><button type="button" id="close">닫기</button></div>' +
    body;
  $("#close").onclick = () => modal.close();
  modal.showModal();
  modal.scrollTop = 0;
}
const pair = (a, b) =>
  '<div class="pair"><span>' + a + "</span><span>" + b + "</span></div>";
$("#list").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const p = items[b.closest("article").dataset.i],
    op = b.dataset.action;
  if (op === "detail") {
    open(
      text(p.name),
      "<p>" +
        money(p.price) +
        " · " +
        status(p) +
        "</p>" +
        Object.entries(p.items)
          .map(([id, n]) =>
            pair(
              text(names[id]) + " × " + fmt(n),
              money(n * state.values[id] * state.values.won),
            ),
          )
          .join("") +
        "<hr>" +
        Object.keys(groups)
          .filter((v) => !groups[v] || groups[v].some((k) => k in p.items))
          .map((v) =>
            pair(
              v + " 효율",
              money(calc(p, v).value) + " · " + pct(calc(p, v).rate),
            ),
          )
          .join("") +
        "<p>모집 환산은 쥬얼 300개당 1회에 티켓 수를 더합니다. 픽업은 일반티켓을 제외합니다.</p>",
    );
    return;
  }
  state.qty[p.id] = Math.min(
    p.limit,
    Math.max(0, num(p) + (op === "plus" ? 1 : -1)),
  );
  save();
};
$("#tabs").onclick = (e) => {
  if (e.target.tagName === "BUTTON") {
    view = e.target.textContent;
    render();
  }
};
$("#search").oninput = $("#sort").onchange = render;
$("#only").onclick = () => {
  only = !only;
  render();
};
$("#cart").onclick = () => {
  open(
    "구매 계획",
    selected()
      .map((p) => pair(text(p.name) + " × " + num(p), money(num(p) * p.price)))
      .join("") +
      "<hr>" +
      summary() +
      '<p>검색과 효율 기준에 관계없이 선택한 모든 상품을 합산합니다.</p><button type="button" id="clear">선택 비우기</button>',
  );
  $("#clear").onclick = () => {
    if (confirm("구매 계획을 비울까요?")) {
      state.qty = {};
      only = false;
      save();
      modal.close();
    }
  };
};
$("#settings").onclick = () => {
  open(
    "재화 가치 설정",
    '<p>재화 한 단위의 가치를 쥬얼로 입력하세요. 시간제 재화와 선택상자는 각각 직접 설정합니다.</p><div class="actions"><button type="button" id="download">설정·계획 저장</button><button type="button" id="upload">불러오기</button><input hidden type="file" accept=".json" id="file"></div>' +
      [{ id: "won", name: "쥬얼당 원화 (원)" }, ...resources]
        .map(
          (r) =>
            `<label>${text(r.name)}<input type="number" name="${r.id}" value="${state.values[r.id]}" required min="0" max="1000000000" step="any"></label>`,
        )
        .join("") +
      '<div class="actions"><button class="primary">적용하기</button><button type="button" id="reset">기본값 채우기</button></div>',
  );
  $("#reset").onclick = () => {
    for (const k in defaults) form.elements[k].value = defaults[k];
  };
  $("#download").onclick = () => {
    const a = document.createElement("a");
    a.download = "nikke-package.json";
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(state)], { type: "application/json" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  $("#upload").onclick = () => $("#file").click();
  $("#file").onchange = async (e) => {
    try {
      const next = parse(await e.target.files[0].text());
      if (confirm("저장된 단가와 구매 계획을 파일 내용으로 교체할까요?")) {
        state = next;
        save();
        modal.close();
      }
    } catch {
      alert("설정 파일을 확인하세요.");
    }
  };
};
form.onsubmit = (e) => {
  e.preventDefault();
  for (const k in defaults) state.values[k] = form.elements[k].valueAsNumber;
  save();
  modal.close();
};
render();
