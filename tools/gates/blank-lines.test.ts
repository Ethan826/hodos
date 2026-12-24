import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fixtureProject, repository } from "./lint-fixtures.ts";
import { pathFromRoot } from "./system-path.ts";

const folders = ["src", "test", "tools/gates"];

/** Lists all TypeScript and JavaScript files in the three checked trees. */
const filesIn = (root: string, folder: string) => {
  const entries = readdirSync(join(root, folder), {
    recursive: true,
    withFileTypes: true,
  });
  const sourceFile = (entry: (typeof entries)[number]) =>
    entry.isFile() && /\.[jt]s$/u.test(entry.name);
  const relativeName = (entry: (typeof entries)[number]) =>
    pathFromRoot(root, join(entry.parentPath, entry.name));
  return entries.filter(sourceFile).map(relativeName);
};

/** Reports a blank final line or two consecutive blank lines. */
const hasExtraLine = (text: string) => {
  if (text === "") return false;
  const lines = text.replace(/\r?\n$/u, "").split(/\r?\n/u);
  const blank = (line: string) => /^[ \t]*$/u.test(line);
  const extra = (line: string, index: number) => {
    const next = lines[index + 1];
    return blank(line) && (next === undefined || blank(next));
  };
  return lines.some(extra);
};

const violations = (root: string, files: ReadonlyArray<string>) => {
  assert.ok(files.length > 0, "no source or gate files found");
  const broken = (file: string) =>
    hasExtraLine(readFileSync(join(root, file), "utf8"));
  return files.filter(broken);
};

await test("all source, test and gate files have single blank lines", () => {
  const list = (folder: string) => filesIn(repository, folder);
  assert.deepEqual(violations(repository, folders.flatMap(list)), []);
});

await test("blank line gate reports every folder including ordinary gates", context => {
  const root = fixtureProject(context, {
    "src/domain/example.ts": "a\n\n",
    "test/domain/example.ts": "a\n\n\nb\n",
    "tools/gates/inventory.ts": "a\n\n",
    "tools/gates/example.js": "a\n\nb\n",
    "tools/gates/bad.js": "\n\na\n",
    "src/domain/space.ts": "a\n \t",
    "test/domain/only.ts": "\n",
  });
  const list = (folder: string) => filesIn(root, folder);
  assert.deepEqual(violations(root, folders.flatMap(list)).sort(), [
    "src/domain/example.ts",
    "src/domain/space.ts",
    "test/domain/example.ts",
    "test/domain/only.ts",
    "tools/gates/bad.js",
    "tools/gates/inventory.ts",
  ]);
});

await test("blank line gate refuses an empty list", () => {
  assert.throws(() => violations(repository, []), /no source or gate files/u);
});
