import { stage } from "./publish.mjs";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "nikke-test-"));
const read = (f) => JSON.parse(readFileSync(f, "utf8"));
const catalog = read("site/catalog.json");
const b = read("kit/example.json");
b.batch = "20990102-validation";
const event = {
  repository: { full_name: "BBQJ/nikke-package" },
  ref: "refs/heads/main",
  sender: { id: 165973951 },
  inputs: { operation: "validate", package_json: JSON.stringify(b) },
};
const run = (changes = {}, actor = "BBQJ") =>
  stage({ ...event, ...changes }, actor, catalog, dir);
try {
  for (const changes of [
    { sender: { id: 0 } },
    { ref: "refs/heads/test" },
    { repository: { full_name: "other/repo" } },
    ...[
      { ...b, batch: "../../x" },
      { ...b, offers: [] },
      { ...b, batch: catalog.history[0].batch },
    ].map((x) => ({
      inputs: { ...event.inputs, package_json: JSON.stringify(x) },
    })),
  ])
    assert.throws(() => run(changes));
  assert.throws(() => run({}, "guest"));
  assert.deepEqual(readdirSync(dir), []);
  const file = run();
  assert.deepEqual(read(join(dir, file)), b);
  assert.throws(() => run(), { code: "EEXIST" });
  console.log("관리자 및 중복 등록 검사 통과");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
