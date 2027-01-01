import { applyLegacyPeriod } from "./docs/collections.js";
import {
  readFileSync,
  writeFileSync,
  readdirSync,
  cpSync,
  mkdirSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { preview, applyBatch } from "./docs/register.js";
import { defaults, derive, calculate } from "./docs/math.js";
import assert from "node:assert/strict";
const read = (f) => JSON.parse(readFileSync(f, "utf8"));
const d = read("docs/catalog.json");
d.labels = Object.fromEntries(
  read("kit/resources.json").map((r) => [r.resource_id, r.package_label]),
);
d.history = read("kit/previous.json");
applyLegacyPeriod(d);
const index = d.views.전체.map(({ row, name, price, desc, hidden }) => ({
  row,
  name,
  price,
  desc,
  hidden,
}));
const ids = new Set(
  Object.values(d.views)
    .flat()
    .map((p) => p.id),
);
const v = derive(d, defaults(d));
for (const file of readdirSync("updates").sort()) {
  if (file === "README.md") continue;
  assert(file.endsWith(".json"), "updates에는 JSON 파일만 추가하세요.");
  try {
    const plan = preview(d, readFileSync("updates/" + file, "utf8"), file);
    for (const { rows } of plan)
      for (const [view, p] of Object.entries(rows)) {
        assert(!ids.has(p.id));
        ids.add(p.id);
        const c = calculate(p, v, {}, {}, view);
        assert(Number.isFinite(c.total) && Number.isFinite(c.rate));
      }
    applyBatch(d, plan);
    console.log(file, plan.length, "건 검증 완료");
  } catch (e) {
    throw Error(file + " · " + e.message);
  }
}
cpSync("docs", "site", { recursive: true });
const info = readFileSync("site-info.html", "utf8");
for (const name of ["index", "values", "admin"]) {
  const file = "site/" + name + ".html";
  const html = readFileSync(file, "utf8");
  assert(html.includes("<!-- site-info -->"));
  writeFileSync(file, html.replace("<!-- site-info -->", () => info));
}
writeFileSync("site/catalog.json", JSON.stringify(d));
mkdirSync("site/kit", { recursive: true });
for (const f of ["START.md", "resources.json", "example.json"])
  cpSync("kit/" + f, "site/kit/" + f);
for (const [file, data] of [
  ["history", d.history],
  ["sheet-index", index],
])
  writeFileSync("site/kit/" + file + ".json", JSON.stringify(data, null, 2));
execFileSync(
  "python",
  [
    "-m",
    "zipfile",
    "-c",
    "../nikke-web-kit.zip",
    "START.md",
    "example.json",
    "history.json",
    "resources.json",
    "sheet-index.json",
  ],
  { cwd: "site/kit" },
);
console.log("웹 키트 갱신 완료", d.views.전체.length);
