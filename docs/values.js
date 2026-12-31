import { d, state, save, blank, parse, $, text, fmt, money } from "./store.js";
import { derive } from "./math.js";
const form = $("#values");
$("#info").textContent =
  d.date +
  " · 재화가치기준 D6~D72 + 웹 전용 단가 · " +
  d.levels.length +
  "개 전초기지 레벨";
const input = ([id, name, x]) =>
  `<input name="${id}" aria-label="${text(name)}" type="number" step="${id === "G14" ? 1 : "any"}" min="${id === "G14" ? 1 : 0}" max="${id === "G14" ? d.levels.length : 1e9}" required value="${state.values[id]}">`;
const field = (r) =>
  `<label>${text(r[1])} · ${r[0]} (기본 ${r[2]}) ${input(r)}</label>`;
$("#won").innerHTML = field(d.resources[0]);
const costs = d.resources.filter(
  ([id]) => id.startsWith("D") || id.startsWith("WEB_"),
);
$("#inputs").innerHTML = costs
  .map(
    (r) =>
      `<div class="entry"><span>${text(r[1])}<span class="sub">${r[0].startsWith("WEB_") ? "웹 전용" : r[0]}</span></span><span>${fmt(r[2], 4)}</span>${input(r)}<span id="price${r[0]}"></span></div>`,
  )
  .join("");
$("#level").innerHTML = d.resources.slice(-4).map(field).join("");
$("#find").oninput = () => {
  const clean = (s) => s.toLowerCase().replace(/\s/g, "");
  Array.from($("#inputs").children).forEach(
    (row, i) =>
      (row.hidden = !clean(costs[i][0] + costs[i][1]).includes(
        clean($("#find").value),
      )),
  );
};
let overrides = { ...state.overrides };
const units = ["크레디트", "배틀데이터셋", "코어더스트"];
function preview() {
  const v = derive(
    d,
    Object.fromEntries(
      d.resources.map(([id, , x]) => [
        id,
        form.elements[id].validity.valid ? form.elements[id].valueAsNumber : x,
      ]),
    ),
    overrides,
  );
  const example = (1500 * v.D6 + 5 * v.D9 + 10 * v.D8 + 180 * v.D17) * v.E6;
  $("#example").innerHTML =
    `<p>퍼스트 크리스마스 패키지 Ⅰ · 무료쥬얼 1,500개 + 고급티켓 5장 + 일반티켓 10장 + 코어더스트 180시간</p><b>${money(example)} ÷ 30,000원 = ${fmt(example / 300)}%</b>`;
  for (const [id] of costs) $("#price" + id).textContent = money(v[id] * v.E6);
  $("#production").innerHTML = units
    .map(
      (name, i) =>
        `<div class="pair"><span>${name}<span class="sub">분당 기본 ${fmt(d.levels[v.G14 - 1][i], 5)}</span></span><span>시간당 ${fmt(v["HIJ"[i] + 22], 4)}</span></div>`,
    )
    .join("");
  const names = Object.fromEntries(
    [...d.resources, ...d.auto].map(([id, n]) => [id, n]),
  );
  names.H22 = "시간당 크레디트";
  names.I22 = "시간당 배틀데이터셋";
  names.J22 = "시간당 코어더스트";
  const card = ([id, name, f, x]) =>
    `<div class="box"><div class="pair"><strong>${text(name)}</strong><b>${fmt(v[id], 7)} 쥬얼</b></div><p>${text(
      f
        .replace(/[A-Z]+\d+/g, (k) => names[k] || k)
        .replaceAll("*", " × ")
        .replaceAll(",", " , "),
    )}</p><code>${id} = ${text(f)}</code><p>기본 ${fmt(x, 7)} 쥬얼 · 현재 ${fmt(v[id] * v.E6, 6)}원</p>${id in overrides ? '<button type="button" data-auto="' + id + '">이전 수동 단가 해제</button>' : ""}</div>`;
  $("#production").innerHTML += d.auto.slice(0, 3).map(card).join("");
  $("#computed").innerHTML = d.auto.slice(3).map(card).join("");
  const quick = 2 * (v.D15 + v.D16 + v.D17 + v.D43) + 5 * v.D19;
  const costume = [
    6000 - 25 * v.D8 - 50 * v.D11,
    6000 - 15 * v.D8 - 10 * v.D9 - 50 * v.D10 - 50 * v.D11,
  ].map((x) => money(Math.max(0, x) * v.E6));
  $("#extras").innerHTML =
    `<h3>패스 코스튬의 잔여 가격</h3><p>6,000쥬얼에서 다른 구성품을 뺀 값입니다. D65·D66의 직접 단가에는 반영하지 않습니다.</p>
 <p>미션패스 · 일반티켓 25장, SSR몰드 50개 차감 → ${costume[0]}</p><p>이벤트패스 · 일반 15장, 고급 10장, SR·SSR몰드 각 50개 차감 → ${costume[1]}</p>
 <h3>단기섬멸 1회 · ${fmt(quick, 4)} 쥬얼</h3><p>세 생산 재화 각 2시간 + 리사이클에너지 2개 + 모듈하이부스트 5개입니다. 지휘관 경험치와 랜덤 장비는 제외합니다.</p><p>회차별 소모 쥬얼 · ${d.costs.join(" / ")}</p>
 <details><summary>싱크로 레벨업에 필요한 생산 시간</summary><p>구간별 크레디트 / 배틀데이터셋 / 코어더스트 순서입니다.</p>${d.sync.map(([range, ...q]) => "<p>" + text(range) + " · " + q.map((n, i) => fmt(n / v["HIJ"[i] + 22]) + "시간").join(" / ") + "</p>").join("")}</details>`;
}
const ticket = form.elements.WEB_SELECTION_TICKET;
$("#ticketDefault").hidden =
  ticket.valueAsNumber === blank().values.WEB_SELECTION_TICKET;
$("#ticketDefault").onclick = () => {
  ticket.value = blank().values.WEB_SELECTION_TICKET;
  $("#find").value = "선택 확정 모집 전용 티켓";
  $("#find").oninput();
  preview();
  ticket.focus();
};
form.oninput = (e) => {
  if (e.target.name) preview();
};
form.onclick = (e) => {
  if (e.target.dataset.auto) {
    delete overrides[e.target.dataset.auto];
    preview();
  }
};
$("#reset").onclick = () => {
  for (const [id, x] of Object.entries(blank().values))
    form.elements[id].value = x;
  overrides = {};
  preview();
};
form.onsubmit = (e) => {
  e.preventDefault();
  for (const [id] of d.resources)
    state.values[id] = form.elements[id].valueAsNumber;
  state.overrides = overrides;
  save();
  location.href = "./";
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
    if (
      confirm(
        "저장된 단가, 구매 계획과 구매 완료 기록을 파일 내용으로 교체할까요?",
      )
    ) {
      Object.assign(state, next);
      save();
      location.reload();
    }
  } catch {
    alert("설정 파일을 확인하세요.");
  }
};
preview();
