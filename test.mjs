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
  // 시트 N열보다 일반티켓 5장을 더 반영하는 운영자 승인 예외
  const corrected = view === "전체" && [342, 343, 350, 351].includes(row);
  if (pulls !== null)
    near(c.pulls, pulls + (corrected ? 5 : 0), view + row + " pulls");
}
assert.equal(d.views.전체.length, 410);
assert.equal(derive(d, { ...base, D25: 100 }).J29, 300);
assert.equal(derive(d, { ...base, G14: 1, H14: 0 }).H22, 2160);
const monthly = d.views.전체.find((p) => p.row === 281);
assert.equal(
  calculate(monthly, v, d.slots, { "월정액!D7": 1 }, "전체").rest,
  1500,
);
console.log(checks.length, "verified");
import { inGroup, christmas, familyOf, contents } from "./docs/collections.js";
import history from "./kit/previous.json" with { type: "json" };
import resources from "./kit/resources.json" with { type: "json" };
const catalog = {
  history,
  labels: Object.fromEntries(
    resources.map((x) => [x.resource_id, x.package_label]),
  ),
};
for (const [k, n] of Object.entries({
  전체: 12,
  픽업: 12,
  뽑기: 12,
  코더: 6,
  스킬칩: 4,
  모듈: 4,
})) {
  const set = d.views[k].filter((p) => inGroup(p, k, christmas));
  assert.equal(set.length, n);
  assert.equal(new Set(set.map((p) => familyOf(p, k))).size, n);
  for (const p of set) {
    const offer = history.find((q) => q.family === familyOf(p, k));
    assert.equal(offer.price, p.price);
    assert.equal(
      offer.name.replaceAll(" ", ""),
      p.name.split("\n")[0].replaceAll(" ", ""),
    );
    assert.equal(contents(catalog, p, k).length, offer.grants.length);
  }
}
for (const [group, count] of Object.entries({
  all: 137,
  일간: 9,
  주간: 9,
  월간: 10,
  신규: 7,
  복귀: 5,
})) {
  assert.equal(
    d.views.전체.filter((p) => !p.hidden && inGroup(p, "전체", group)).length,
    count,
  );
}

for (const view of ["전체", "픽업", "뽑기"]) {
  const passes = d.views[view].filter((p) => p.name === "특뽑패스");
  assert.equal(passes.length, 1);
  assert.equal(passes[0].price, 30000);
  assert(!d.views[view].some((p) => /DRINK PASS|MONK PASS/i.test(p.name)));
}
import { visible, tier } from "./docs/collections.js";
assert.deepEqual([0.79999, 0.8, 0.99999, 1, 1.2].map(tier), [
  "normal",
  "high",
  "high",
  "excellent",
  "excellent",
]);
const now = Date.parse("2026-12-30T05:00:00+09:00");
for (const item of [
  { hidden: true },
  { batch: "a", start: "2026-12-31" },
  { batch: "b", end: "2026-12-30" },
]) {
  assert(!visible(item, false, now));
  assert(visible(item, true, now));
}
assert(visible({ batch: "b", end: "2026-12-30" }, false, now - 1));
assert(visible({ hidden: false }, false));
import { initialGroup, groups, applyLegacyPeriod } from "./docs/collections.js";
assert.equal(initialGroup(d, null, now), christmas);
assert.equal(initialGroup(d, "all", now), "all");
assert.equal(initialGroup(d, "주간", now), "주간");
const groupAt = (date, requested = null) =>
  initialGroup(
    {
      views: {
        전체: [
          { batch: "20270101-a", start: "2027-01-01", end: "2027-01-10" },
          { batch: "20270104-b", start: null, end: "2027-01-08" },
        ],
      },
    },
    requested,
    Date.parse(date + "+09:00"),
  );
assert.equal(groupAt("2026-12-31T23:59:59"), "all");
assert.equal(groupAt("2027-01-01T00:00:00"), "20270101-a");
assert.equal(groupAt("2027-01-04T00:00:00"), "20270104-b");
assert.equal(groupAt("2027-01-04T00:00:00", "christmas"), "20270104-b");
assert.equal(groupAt("2027-01-08T05:00:00"), "20270101-a");
assert.equal(groupAt("2027-01-10T05:00:00"), "all");
import { purchaseKey } from "./docs/collections.js";
const keyFor = (tab, row) =>
  purchaseKey(
    d.views[tab].find((p) => p.row === row),
    tab,
  );
assert.equal(keyFor("전체", 417), keyFor("픽업", 43));
assert.notEqual(keyFor("전체", 417), keyFor("전체", 418));
assert.notEqual(keyFor("전체", 342), keyFor("전체", 350));
assert.notEqual(
  purchaseKey({ batch: "20270101-shop", family: "pass" }, "전체"),
  purchaseKey({ batch: "20270102-shop", family: "pass" }, "전체"),
);
import { supplement } from "./docs/purpose.js";
const expanded = supplement(applyLegacyPeriod(structuredClone(d)));
const supplemented = Object.values(expanded.views).flat();
assert.equal(new Set(supplemented.map((p) => p.id)).size, supplemented.length);
const counts = {
  all: [
    [137, 120, 128, 54, 19, 14],
    [410, 400, 410, 134, 69, 50],
  ],
  [christmas]: [
    [12, 3, 3, 6, 4, 4],
    [12, 12, 12, 6, 4, 4],
  ],
  일간: [
    [9, 9, 9, 2, 2, 0],
    [13, 13, 13, 3, 2, 0],
  ],
  주간: [
    [9, 7, 9, 4, 1, 0],
    [14, 12, 14, 5, 2, 0],
  ],
  월간: [
    [10, 10, 10, 2, 2, 1],
    [18, 18, 18, 5, 3, 2],
  ],
  신규: [
    [7, 3, 7, 2, 0, 0],
    [9, 4, 9, 2, 1, 0],
  ],
  복귀: [
    [5, 4, 5, 1, 0, 1],
    [6, 5, 6, 2, 0, 1],
  ],
  팝업: [
    [54, 54, 54, 34, 0, 0],
    [98, 98, 98, 54, 0, 0],
  ],
  패스: [
    [3, 2, 3, 1, 0, 0],
    [6, 4, 6, 2, 0, 0],
  ],
};
for (const [group, expected] of Object.entries(counts)) {
  for (const hidden of [false, true]) {
    assert.deepEqual(
      Object.entries(expanded.views).map(
        ([tab, rows]) =>
          rows.filter((p) => visible(p, hidden, now) && inGroup(p, tab, group))
            .length,
      ),
      expected[+hidden],
      group,
    );
  }
}
const source = new Map(d.views.전체.map((p) => [p.id, p]));
for (const [tab, rows] of Object.entries(expanded.views)) {
  for (const p of rows.filter((p) => p.fromMain)) {
    const main = source.get(p.fromMain);
    assert.equal(purchaseKey(p, tab), purchaseKey(main, "전체"));
    assert.equal(main.hidden, p.hidden);
    for (const rates of [
      v,
      derive(d, { ...base, D6: 2, D8: 360, D9: 80, D17: 24, G14: 1, E6: 7 }),
    ]) {
      const t = calculate(p, rates, d.slots, {}, tab);
      const ref = calculate(main, rates, d.slots, {}, "전체");
      near(t.total, ref.total, p.id);
      if (tab === "뽑기") near(t.main, ref.main, p.id);
      if (main.name.startsWith("(팝업)") && tab === "픽업")
        near(t.main, main.counts[0] * rates.D6 * rates.E6, p.id);
    }
  }
}
for (const [r, amt] of [
  [306, 390],
  [327, v.J24 * 1200 * 5],
  [361, 1125],
  [378, v.J24 * 300 * 5],
]) {
  const p = expanded.views.코더.find((p) => p.row === r);
  near(calculate(p, v, d.slots, {}, "코더").main, amt, p.id);
}
for (const r of [342, 343, 350, 351]) {
  const p = expanded.views.뽑기.find((p) => p.row === r);
  const c = calculate(p, v, d.slots, {}, "뽑기");
  const tickets = r % 2 ? 25 : 20;
  near(c.main, (p.counts[0] + tickets * 150) * 5, p.id);
  near(c.pulls, p.counts[0] / 300 + tickets, p.id);
}
console.log(
  supplemented.length - all.length,
  "보완 항목과 108개 필터 조합 검증 완료",
);
import { ticketDifference } from "./docs/purpose.js";
for (const key of ["전체", "뽑기"]) {
  const flagged = expanded.views[key].filter((p) => ticketDifference(p, key));
  assert.equal(flagged.length, 0);
  const passes = expanded.views[key].filter((p) => p.name === "미션 패스");
  assert.equal(passes.length, 2);
  assert.equal(passes.find((p) => p.desc.includes("SSR몰드")).hidden, true);
  assert.equal(passes.find((p) => p.desc.includes("하이퀄리티")).hidden, false);
}

const ended = Date.parse("2026-12-31T05:00:00+09:00");
assert.equal(initialGroup(expanded, null, ended), "all");
assert(!groups(expanded, false, ended).some(([id]) => id === christmas));
assert(groups(expanded, true, ended).some(([id]) => id === christmas));
for (const [view, rows] of Object.entries(expanded.views)) {
  for (const p of rows.filter((p) => inGroup(p, view, christmas))) {
    assert(!visible(p, false, ended));
    assert(visible(p, true, ended));
  }
}
