import assert from "node:assert/strict";
import { preview, period, applyBatch } from "./docs/register.js";
import { calculate, defaults, derive } from "./docs/math.js";
import d from "./docs/catalog.json" with { type: "json" };
import example from "./kit/example.json" with { type: "json" };
import resources from "./kit/resources.json" with { type: "json" };
import previous from "./kit/previous.json" with { type: "json" };
d.history = structuredClone(previous);
d.labels = Object.fromEntries(
  resources.map((r) => [r.resource_id, r.package_label]),
);
assert.deepEqual(Object.keys(d.labels).sort(), Object.keys(d.legacy).sort());
const inspect = (b) => preview(d, JSON.stringify(b), b.batch + ".json");
assert.throws(() => inspect(example), /예시/);
const b = { ...example, batch: "20990101-test" };
const item = b.offers[0];
const plan = inspect(b);
assert.deepEqual(Object.keys(plan[0].rows), ["전체", "픽업", "뽑기", "코더"]);
const suite = {
  ...b,
  offers: previous.map(({ batch, ...p }) => ({
    ...p,
    type: "fixed",
    currency: "KRW",
    event: "테스트용 별도 회차",
  })),
};
for (const { rows, offer } of inspect(suite)) {
  const original = d.views.전체.find(
    (p) => p.id === previous[0].batch + "-" + offer.family,
  );
  for (const won of [5, 10]) {
    const v = derive(d, { ...defaults(d), E6: won });
    const calc = (p) => calculate(p, v, {}, {}, "전체");
    assert.equal(calc(original).total, calc(rows.전체).total);
    assert(Math.abs(calc(original).pulls - calc(rows.전체).pulls) < 1e-7);
  }
}
for (const resource of resources) {
  const p = inspect({
    ...b,
    offers: [
      { ...item, grants: [{ resource_id: resource.resource_id, quantity: 3 }] },
    ],
  })[0];
  const v = derive(d, defaults(d));
  assert.equal(
    calculate(p.rows.전체, v, {}, {}, "전체").total,
    v[d.legacy[resource.resource_id]] * 3 * v.E6,
  );
}
for (const patch of [
  { name: "<a>" },
  { limit: 0 },
  { price: "30000" },
  { currency: "USD" },
  { type: "choice" },
  { start: "2099-02-30" },
  { start: "2099-02-12" },
  { grants: [...item.grants, ...item.grants] },
  { grants: [{ resource_id: "unknown", quantity: 1 }] },
  { token: "test" },
]) {
  assert.throws(() => inspect({ ...b, offers: [{ ...item, ...patch }] }));
}
assert.throws(() => inspect({ ...b, offers: [item, item] }));
const end = Date.parse("2099-01-15T05:00:00+09:00");
assert.equal(period(item, end - 1), "판매 중");
assert.equal(period(item, end), "판매 종료");
assert.equal(period(item, 0), "판매 예정");
assert.equal(period({}), "기간 미확인");
applyBatch(d, plan);
assert.throws(() => inspect(b), /회차/);
const resale = { ...b, batch: "20990201-test" };
assert.throws(() => inspect(resale), /이미/);
assert.throws(
  () => inspect({ ...resale, offers: [{ ...item, price: 33000 }] }),
  /버전/,
);
const next = inspect({
  ...resale,
  offers: [{ ...item, start: "2099-02-01", end: null }],
});
assert.notEqual(next[0].rows.전체.id, plan[0].rows.전체.id);
console.log("등록, 12종 회귀, 29종 재화, 날짜, 중복 및 재판매 검증 통과");
