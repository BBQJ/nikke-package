export const defaults = (d) =>
  Object.fromEntries(d.resources.map(([id, , v]) => [id, v]));
export function derive(d, values, overrides = {}) {
  const v = { ...values };
  d.levels[v.G14 - 1].forEach((base, i) => {
    const c = "HIJ"[i];
    v[c + 20] = base * (1 + v[c + 14] / 100);
    v[c + 22] = 60 * v[c + 20];
    v[c + 24] = (v["D" + (15 + i)] * (i === 2 ? 1 : 1000)) / v[c + 22];
  });
  const max = Math.max;
  Object.assign(v, {
    J27: v.D15 + v.D16 + v.D17,
    J28: max(v.D15 * 3, v.D16, v.D17),
    J29: max(v.D23 * 9, v.D24 * 7, v.D25 * 3),
    J30: max(v.D26 * 9, v.D27 * 7, v.D28 * 3),
    J31: v.D23 * 18 + v.D24 * 12 + v.D25 * 6,
    J32: v.D26 * 9 + v.D27 * 6 + v.D28 * 3,
    J33: max(v.D36, v.D37, v.D38) * 50,
    J34: v.H24 * 40 + v.D20 * 4,
    J35: v.D50 / 200,
  });
  return Object.assign(v, overrides);
}
export function calculate(p, v, slots, picks, view) {
  function amount(node) {
    if (typeof node === "number") return node;
    if (typeof node === "string") return v[node];
    const [op, a, b] = node;
    switch (op) {
      case "pick": {
        const slot = slots[a];
        return amount(slot.options[picks[a] ?? slot.index][1]);
      }
      case "max":
        return Math.max(...node.slice(1).map(amount));
      case "*":
        return amount(a) * amount(b);
      case "/":
        return amount(a) / amount(b);
      case "+":
        return amount(a) + amount(b);
      case "-":
        return amount(a) - amount(b);
      default:
        throw Error(op);
    }
  }
  const [main, rest] = p.parts.map(amount),
    total = main + rest;
  const [j, t, a] = p.counts || [0, 0, 0];
  return {
    main,
    rest,
    total,
    rate: (view === "전체" ? total : main) / p.price,
    pulls: p.counts ? j / 300 + a + (view === "픽업" ? 0 : t) : null,
  };
}
