import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import { projectConfig } from "./compiler-fixture.ts";
import { repository } from "./lint-fixtures.ts";
import { slashPath } from "./system-path.ts";

const sources = readdirSync(join(repository, "src"), { recursive: true })
  .map(file => "src/" + slashPath(String(file)))
  .filter(path => path.endsWith(".ts"));

const { options } = projectConfig("tsconfig.json");
const guard = slashPath(join(repository, "src/domain/is-tagged.ts"));

/**
 * Whether an import or re-export resolves to the guard. Resolving the path
 * also finds imports written without an extension or with `.js`.
 */
const importsGuard = (path: string, text: string): boolean => {
  const source = slashPath(join(repository, path));
  const resolvesToGuard = ({ fileName }: ts.FileReference): boolean => {
    const { resolvedModule } = ts.resolveModuleName(
      fileName,
      source,
      options,
      ts.sys,
    );
    return (
      resolvedModule !== undefined
      && slashPath(resolvedModule.resolvedFileName) === guard
    );
  };
  return ts.preProcessFile(text).importedFiles.some(resolvesToGuard);
};

const usesGuard = (path: string): boolean =>
  importsGuard(path, readFileSync(join(repository, path), "utf8"));

await test("the guard is found through alternate import spellings", () => {
  const source = "src/domain/example.ts";
  const spellings = [
    'export * from "./is-tagged";',
    'export * from "./is-tagged.js";',
  ];
  const found = spellings.filter(text => importsGuard(source, text));
  assert.deepEqual(found, spellings);
});

await test("two files alone use the guard for tags", () => {
  assert.ok(sources.length > 100, "too few files");
  const users = sources.filter(usesGuard);
  assert.deepEqual(users.sort(), [
    "src/format/public-query-failure.ts",
    "src/format/public-route-failure.ts",
  ]);
});
