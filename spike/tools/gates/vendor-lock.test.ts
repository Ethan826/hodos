import assert from "node:assert/strict";
import { readFileSync, renameSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { repository } from "./lint-fixtures.ts";
import { parseLock, verifyLock } from "./vendor-lock.ts";
import { vendorProject } from "./vendor.fixtures.ts";

const lock = readFileSync(
  join(repository, "tools/vendor/vendor.lock.json"),
  "utf8",
);
for (const [directory, filename] of [
  ["skills-lint", "bundle.verify.js"],
  ["tarlatan-limits", "eslint.limits.rules.js"],
] satisfies Array<[string, string]>) {
  for (const plant of [
    "alter",
    "missing",
    "extra",
    "file link",
    "directory link",
  ]) {
    await test(`vendor ${directory} rejects ${plant}`, context => {
      const root = vendorProject(context);
      const bundle = join(root, "tools/vendor", directory);
      const file = join(bundle, filename);
      assert.ok(verifyLock(root) > 0);
      if (plant === "alter")
        writeFileSync(file, readFileSync(file).toString().replace("/", "!"));
      if (plant === "missing") renameSync(file, join(root, filename));
      if (plant === "extra") writeFileSync(join(bundle, "extra"), "");
      if (plant === "file link") {
        renameSync(file, join(root, filename));
        symlinkSync(join(root, filename), file);
      }
      if (plant === "directory link") {
        renameSync(bundle, join(root, directory));
        symlinkSync(join(root, directory), bundle);
      }
      assert.throws(() => verifyLock(root), /vendor/);
    });
  }
}

await test("strict lock structure", () => {
  assert.ok(parseLock(lock).size === 2);
  const firstFile =
    /\{\s*"path": "README.md",\s*"sha256": "[a-f0-9]+"\s*\}/u.exec(lock)?.[0];
  assert.ok(firstFile);
  const firstBundle = /\{\s*"directory": "skills-lint"[\s\S]*?\n {4}\}/u.exec(
    lock,
  )?.[0];
  assert.ok(firstBundle);
  for (const malformed of [
    "{",
    lock.replace(
      '"schemaVersion": 1',
      '"schemaVersion": 1, "schemaVersion": 1',
    ),
    lock.replace('"schemaVersion": 1', '"schemaVersion": 2'),
    lock.replace(/"sha256": "[a-f0-9]+"/u, '"sha256": "bad"'),
    lock.replace('"skills-lint"', '"unknown"'),
    lock.replace(firstBundle + ",", ""),
    lock.replace('"tarlatan-limits"', '"skills-lint"'),
    lock.replace(firstFile, firstFile + "," + firstFile),
    lock.replace('"README.md"', '"../README.md"'),
  ])
    assert.throws(() => parseLock(malformed));
});
