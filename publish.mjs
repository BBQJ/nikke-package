import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { parseFile, preview } from "./docs/register.js";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

export function stage(event, actor, catalog, dir = "updates") {
  assert.equal(event.repository.full_name, "BBQJ/nikke-package");
  assert.equal(event.ref, "refs/heads/main");
  assert.equal(event.sender.id, 165973951);
  assert.equal(actor, "BBQJ");
  const { package_json: raw, operation } = event.inputs;
  assert(["validate", "publish"].includes(operation));
  const file = JSON.parse(raw).batch + ".json";
  const batch = parseFile(raw, file);
  preview(catalog, raw, file);
  writeFileSync(dir + "/" + file, JSON.stringify(batch) + "\n", { flag: "wx" });
  return file;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = (file) => JSON.parse(readFileSync(file, "utf8"));
  assert.equal(process.env.GITHUB_EVENT_NAME, "workflow_dispatch");
  const event = read(process.env.GITHUB_EVENT_PATH);
  const file = stage(
    event,
    process.env.GITHUB_TRIGGERING_ACTOR,
    read("site/catalog.json"),
  );
  execFileSync(process.execPath, ["build.mjs"], { stdio: "inherit" });
  const git = (...args) => execFileSync("git", args, { stdio: "inherit" });
  git("add", "--", "updates/" + file);
  git(
    "-c",
    "user.name=github-actions[bot]",
    "-c",
    "user.email=41898282+github-actions[bot]@users.noreply.github.com",
    "commit",
    "-m",
    "Register " + file,
  );
  git(
    "push",
    ...(event.inputs.operation === "publish" ? [] : ["--dry-run"]),
    "origin",
    "HEAD:main",
  );
}
