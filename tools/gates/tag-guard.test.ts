import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import { repository } from "./lint-fixtures.ts";
import { slashPath } from "./system-path.ts";

const sources = readdirSync(join(repository, "src"), { recursive: true })
  .map(file => "src/" + slashPath(String(file)))
  .filter(path => path.endsWith(".ts"));

/**
 * Whether a file imports or exports something of `is-tagged.ts`. The core may
 * not either, because one of its files could hand the guard on.
 */
const usesGuard = (path: string): boolean => {
  const text = readFileSync(join(repository, path), "utf8");
  const { importedFiles } = ts.preProcessFile(text);
  return importedFiles.some(({ fileName }) =>
    fileName.endsWith("/is-tagged.ts"),
  );
};

await test("two files alone use the guard for tags", () => {
  assert.ok(sources.length > 100, "too few files");
  const users = sources.filter(usesGuard);
  assert.deepEqual(users.sort(), [
    "src/format/public-query-failure.ts",
    "src/format/public-route-failure.ts",
  ]);
});
