import { batchOf } from "./collections.js";
// 종합표의 어느 행에 이미 목적표 수식이 있는지 기록한다.
// 같은 이름의 다른 상품, 과거 선택표, 목적표 자체의 고정 시나리오를 구분한다.
// 예: 뽑기 33행은 SSR몰드를 주는 구형 미션 패스(282행)이다.
const original = {
  픽업: [
    220, 280, 230, 222, 278, 279, 204, 225, 224, 148, 205, 207, 206, 149, 150,
    410, 407, 221, 285, 406, 409, 408, 405, 404, 402, 403, 416, 415, 414, 413,
    412, 411, 234,
  ],
  뽑기: [
    229, 220, 280, 230, 222, 278, 279, 203, 204, 221, 225, 224, 223, 148, 270,
    285, 205, 207, 271, 261, 234, 252, 232, 231, 206, 282, 233, 149, 150, 410,
    272, 407, 406, 409, 408, 405, 273, 404, 219, 402, 403, 416, 415, 414, 413,
    412, 411,
  ],
  코더: [220, 281, 217, 274, 266, 253, 218, 233, 260, 264, 262, 263, 204],
  스킬칩: [
    168, 281, 169, 100, 99, 217, 105, 109, 277, 108, 268, 258, 257, 218, 219,
  ],
  모듈: [225, 85, 276, 100, 218, 219, 99, 206, 109, 108],
};
const focus = {
  픽업: ["D6", "D7", "D9"],
  뽑기: ["D6", "D7", "D8", "D9"],
  코더: ["D17", "J24", "J27", "J28"],
  스킬칩: [
    "D23",
    "D24",
    "D25",
    "D26",
    "D27",
    "D28",
    "J29",
    "J30",
    "J31",
    "J32",
  ],
  모듈: ["D21"],
};
export const purposeLabels = {
  픽업: "쥬얼·고급티켓",
  뽑기: "쥬얼·일반·고급티켓",
  코더: "코어더스트·그로우세트·보급물자Ⅰ",
  스킬칩: "스킬·버스트 매뉴얼과 관련 상자",
  모듈: "커스텀모듈",
};
function split(node) {
  if (!node) return [];
  return node[0] === "+" ? [...split(node[1]), ...split(node[2])] : [node];
}
function cell(node) {
  return typeof node === "string" ? node : node[1];
}
function subtotal(terms) {
  return terms.length ? ["*", terms.reduce((a, b) => ["+", a, b]), "E6"] : 0;
}
function formula(terms) {
  if (!terms.length) return "0";
  return (
    "(" +
    terms
      .map((t) =>
        typeof t === "string"
          ? t
          : (typeof t[1] === "string" ? t[1] : t[1][1]) + " × " + t[2],
      )
      .join(" + ") +
    ") × E6"
  );
}
export function ticketDifference(p, view) {
  if (view !== "전체" && !(p.fromMain && view === "뽑기")) return null;
  if (p.batch || !p.counts) return null;
  const used = split(p.parts[0]?.[1])
    .filter((t) => cell(t) === "D8")
    .reduce((sum, t) => sum + (typeof t === "string" ? 1 : t[2]), 0);
  const counted = p.counts[1];
  return used === counted
    ? null
    : { used, counted, gap: Math.abs(used - counted) };
}
export function supplement(d) {
  for (const [view, cells] of Object.entries(focus)) {
    const existing = new Set(original[view]);
    for (const p of d.views.전체) {
      // 웹 검수 회차는 자체 목적표와 숨김 규칙을 유지한다.
      if (batchOf(p, "전체") || existing.has(p.row)) continue;
      const terms = p.parts.flatMap((t) => (t ? split(t[1]) : []));
      const main = terms.filter((t) => cells.includes(cell(t)));
      if (!main.length) continue;
      const rest = terms.filter((t) => !cells.includes(cell(t)));
      const row = {
        ...p,
        id: "derived:" + view + ":" + p.id,
        fromMain: p.id,
        parts: [subtotal(main), subtotal(rest)],
        source: [formula(main), formula(rest)],
      };
      if (view !== "픽업" && view !== "뽑기") delete row.counts;
      d.views[view].push(row);
    }
  }
  return d;
}
