import { calculate, status } from "./docs/math.js";
import assert from "node:assert/strict";
import catalog from "./docs/catalog.json" with { type: "json" };
import cases from "./checks.json" with { type: "json" };
const v = Object.fromEntries(catalog.resources.map((r) => [r.id, r.value]));
for (const [id, view, expected, pulls] of cases) {
  const result = calculate(
    catalog.items.find((p) => p.id === id),
    v,
    5,
    view,
  );
  assert(Math.abs(result.rate - expected) < 1e-8, id + view);
  if (pulls !== null) assert(Math.abs(result.pulls - pulls) < 1e-6);
}
const sample = { start: "2026-12-01", end: "2026-12-30" };
const end = Date.parse("2026-12-30T05:00:00+09:00");
assert.equal(status(sample, end - 1), "판매 중");
assert.equal(status(sample, end), "판매 종료");
assert.equal(status({}), "기간 미확인");
console.log(cases.length, "verified");
