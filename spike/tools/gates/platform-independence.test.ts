import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isBuiltin } from "node:module";
import { test } from "node:test";
import ts from "typescript";
import { projectConfig } from "./compiler-fixture.ts";
import { repository } from "./lint-fixtures.ts";
import { pathFromRoot } from "./system-path.ts";

const platformNames = new Set(["process", "navigator"]);

const isPlatformIdentifier = (node: ts.Node) =>
  ts.isIdentifier(node) && platformNames.has(node.text);

const isNodeImport = (node: ts.Node) => {
  if (!ts.isImportDeclaration(node) && !ts.isExportDeclaration(node))
    return false;
  const name = node.moduleSpecifier;
  return name !== undefined && ts.isStringLiteral(name) && isBuiltin(name.text);
};

const platformReferences = (path: string, code: string) => {
  const source = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true);
  const pending: Array<ts.Node> = [source];
  const found: Array<string> = [];
  const collect = (child: ts.Node) => {
    pending.push(child);
  };
  for (const node of pending) {
    if (isPlatformIdentifier(node) || isNodeImport(node)) {
      found.push(node.getText(source));
    }
    ts.forEachChild(node, collect);
  }
  return found;
};

await test("source names neither platform globals nor Node modules", () => {
  const { fileNames } = projectConfig("tsconfig.json");
  assert.ok(fileNames.length > 0);
  for (const filename of fileNames) {
    const path = pathFromRoot(repository, filename);
    const references = platformReferences(path, readFileSync(filename, "utf8"));
    assert.equal(references.length, 0, path + " " + references.join(", "));
  }
});

await test("the platform scan detects identifiers and imports", () => {
  const samples = [
    ["process.platform", "process"],
    ["navigator.platform", "navigator"],
    ['import path from "node:path"', 'import path from "node:path"'],
    ['export { sep } from "path"', 'export { sep } from "path"'],
  ] as const;
  for (const [code, expected] of samples) {
    assert.deepEqual(platformReferences("virtual.ts", code), [expected]);
  }
});
