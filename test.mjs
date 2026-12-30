import { calculate, derive, defaults } from "./docs/math.js";
import assert from "node:assert/strict";
import d from "./docs/catalog.json" with { type: "json" };
import checks from "./checks.json" with { type: "json" };
const base = defaults(d),
  v = derive(d, base);
function near(a, b, k) {
  assert(
    Number.isFinite(a) && Math.abs(a - b) < 1e-7 * Math.max(1, b),
    k + " " + a + " vs " + b,
  );
}
for (const [k, , , x] of d.auto) near(v[k], x, k);
const all = Object.values(d.views).flat();
assert.equal(new Set(all.map((p) => p.id)).size, all.length);
assert.equal(checks.length, all.length);
for (const [view, row, rate, total, pulls] of checks) {
  const p = d.views[view].find((p) => p.row === row);
  const c = calculate(p, v, d.slots, {}, view);
  near(c.rate, rate, view + row);
  near(c.total / p.price, total, view + row + " total");
  if (pulls !== null) near(c.pulls, pulls, view + row + " pulls");
}
assert.equal(d.views.전체.length, 411);
assert.equal(derive(d, { ...base, D25: 100 }).J29, 300);
assert.equal(derive(d, { ...base, G14: 1, H14: 0 }).H22, 2160);
const monthly = d.views.전체.find((p) => p.row === 281);
assert.equal(
  calculate(monthly, v, d.slots, { "월정액!D7": 1 }, "전체").rest,
  1500,
);
console.log(checks.length, "verified");
