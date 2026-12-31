// node build.mjs 이후 실행. 테스트 상품은 메모리에만 추가한다.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { defaults, derive, calculate } from "./docs/math.js";
import { preview, applyBatch } from "./docs/register.js";
import { contents, isPinned } from "./docs/collections.js";

const d = JSON.parse(readFileSync("site/catalog.json", "utf8"));
const kit = JSON.parse(
  execFileSync(
    "python",
    [
      "-c",
      `
import json,zipfile,pathlib
with zipfile.ZipFile('site/nikke-web-kit.zip') as z:
    files=['START.md','resources.json','example.json','history.json','sheet-index.json']
    assert sorted(z.namelist()) == sorted(files)
    for f in files:
        assert z.read(f) == pathlib.Path('site/kit',f).read_bytes()
    print(json.dumps(json.loads(z.read('resources.json'))))
`,
    ],
    { encoding: "utf8" },
  ),
);
assert.equal(kit.length, 31);
assert.deepEqual(
  kit.map((r) => r.resource_id).sort(),
  Object.keys(d.legacy).sort(),
);
assert.deepEqual(Object.keys(d.labels).sort(), Object.keys(d.legacy).sort());
assert.equal(d.legacy.high_quality_access, "D12");
assert.equal(d.legacy.selection_recruit_ticket, "WEB_SELECTION_TICKET");
const base = defaults(d);
assert.equal(Object.keys(base).length, d.resources.length);
assert.deepEqual(
  [base.D12, base.D63, base.WEB_SELECTION_TICKET],
  [10, 6000, 6000],
);
const make = (family, name, price, items) => ({
  family,
  name,
  price,
  version: "v1",
  event: "로컬 검증",
  type: "fixed",
  currency: "KRW",
  limit: 1,
  start: null,
  end: null,
  grants: Object.entries(items).map(([resource_id, quantity]) => ({
    resource_id,
    quantity,
  })),
});
const batch = {
  schema: "nikke-web-1",
  batch: "20991230-resource-check",
  tabName: "단가 검증",
  offers: [
    make("test-a", "특수 모집 패키지 Ⅱ", 85000, {
      free_jewel: 4200,
      advanced_ticket: 20,
      high_quality_access: 50,
    }),
    make("test-b", "특수 모집 패키지 Ⅲ", 149000, {
      free_jewel: 8000,
      advanced_ticket: 30,
      high_quality_access: 50,
    }),
    make("test-c", "2027 선택 확정 모집 패키지", 85000, {
      free_jewel: 4200,
      selection_recruit_ticket: 1,
      skill_choice: 20,
      burst_choice: 20,
      beginner_kit: 80,
      intermediate_kit: 20,
      advanced_kit: 10,
    }),
  ],
};
const check = (b) => preview(d, JSON.stringify(b), b.batch + ".json");
const plan = check(batch);
const [a, b, c] = plan.map((x) => x.rows.전체);
const old = (row) => d.views.전체.find((p) => p.row === row);
const calc = (p, patch = {}, view = "전체") =>
  calculate(p, derive(d, { ...base, ...patch }), d.slots, {}, view);
for (const [p, row, total] of [
  [a, 149, 53500],
  [b, 150, 87500],
]) {
  assert.equal(calc(p).total, total);
  assert.equal(calc(p).rest, 2500);
  assert.equal(calc(p).rate, total / p.price);
  assert.match(p.desc, /하이 퀄리티 엑세스 × 50개/);
  for (const D12 of [0, 10, 25]) {
    const value = total + (D12 - 10) * 50 * 5;
    assert.equal(calc(p, { D12 }).total, value);
    assert.equal(calc(old(row), { D12 }).total, value);
  }
  assert.equal(calc(p, { D11: 0 }).total, total);
}
assert.equal(calc(c).total, 65700);
assert.equal(calc(c, { WEB_SELECTION_TICKET: 0 }).total, 35700);
assert.equal(calc(c).pulls, 14);
assert.equal(
  calc(c).total - calc(c, { WEB_SELECTION_TICKET: 0 }).total,
  6000 * base.E6,
);
assert.equal(calc(c, { D63: 0 }).total, 65700);
assert.equal(calc(old(82)).total, 65700);
assert.deepEqual(calc(old(82), { WEB_SELECTION_TICKET: 0 }), calc(old(82)));
assert.equal(calc(old(82), { D63: 0 }).total, 35700);
assert.deepEqual(Object.keys(plan[2].rows), ["전체", "픽업", "뽑기", "스킬칩"]);
for (const [i, { rows }] of plan.entries())
  for (const [view, row] of Object.entries(rows)) {
    if (view === "전체") continue;
    const original = calc(row, {}, view),
      changed = calc(row, { D12: 0, WEB_SELECTION_TICKET: 0 }, view);
    assert.equal(changed.rate, original.rate);
    assert.equal(changed.pulls, original.pulls);
    assert.equal(changed.total - original.total, i === 2 ? -30000 : -2500);
  }
assert.match(c.desc, /선택 확정 모집 전용 티켓 × 1장/);
for (const id of ["pilgrim_selection_ticket", "ssr_mold", "unknown"])
  assert.throws(
    () =>
      check({ ...batch, offers: [make("bad", "보류", 85000, { [id]: 1 })] }),
    /지원하지 않는 재화/,
  );
assert.throws(
  () =>
    check({
      ...batch,
      offers: [make("zero", "오류", 85000, { selection_recruit_ticket: 0 })],
    }),
  /수량/,
);
applyBatch(d, plan);
assert.equal(contents(d, c, "전체").length, 7);
assert.deepEqual(contents(d, c, "전체")[1], [
  "선택 확정 모집 전용 티켓",
  "1장",
]);
console.log("31종 ZIP 일치, D12 공유, D63 독립, 구성·목적 효율 검증 완료");

const jan = Date.parse("2027-01-01T00:00:00+09:00");
const pinned = d.views.전체.filter((p) => isPinned(p, jan));
assert.equal(pinned.length, 1);
assert.equal(pinned[0].name, "2027 선택 확정 모집 패키지");
assert.equal(calc(pinned[0]).total, 65700);
assert.equal(calc(pinned[0]).rate, 65700 / 85000);
assert(!isPinned(pinned[0], jan - 1));
assert(!isPinned(pinned[0], Date.parse("2027-01-21T05:00:00+09:00")));
assert(!isPinned({ ...pinned[0], batch: "20270101-other" }, jan));
