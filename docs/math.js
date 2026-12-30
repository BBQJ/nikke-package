export const groups = {
  전체: null,
  픽업: ["free_jewel", "advanced_ticket"],
  뽑기: ["free_jewel", "advanced_ticket", "regular_ticket"],
  코더: ["core_hour", "grow_set_hour", "supply_box_1"],
  스킬칩: ["skill_choice", "burst_choice"],
  모듈: ["custom_module"],
};
export function calculate(p, v, won, view) {
  const q = p.items,
    focus = groups[view];
  const value =
    Object.entries(q).reduce(
      (sum, [id, n]) => sum + (!focus || focus.includes(id) ? n * v[id] : 0),
      0,
    ) * won;
  const pulls =
    (q.free_jewel || 0) / 300 +
    (q.advanced_ticket || 0) +
    (view === "픽업" ? 0 : q.regular_ticket || 0);
  return { value, rate: value / p.price, pulls };
}
export function status(p, now = Date.now()) {
  if (p.end && now >= Date.parse(p.end + "T05:00:00+09:00")) return "판매 종료";
  if (p.start && now < Date.parse(p.start + "T00:00:00+09:00"))
    return "판매 예정";
  return p.start && p.end ? "판매 중" : "기간 미확인";
}
