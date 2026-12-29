import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import { projectConfig } from "./compiler-fixture.ts";
import { fixtureProject, repository } from "./lint-fixtures.ts";
import { pathFromRoot } from "./system-path.ts";

/** Only the native-value conversion may consume nullish values. */
const isConversion = (node: ts.Node) => {
  if (!ts.isVariableDeclaration(node)) return false;
  return ts.isIdentifier(node.name) && node.name.text === "fromNullishOr";
};

const isNullishRead = (node: ts.Node) =>
  (ts.isIdentifier(node) && node.text === "undefined")
  || node.kind === ts.SyntaxKind.UndefinedKeyword
  || (ts.isBinaryExpression(node)
    && node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken);

const checkCoreAbsence = (root: string, fileNames: ReadonlyArray<string>) => {
  const failures: Array<string> = [];
  let scanned = 0;
  for (const filename of fileNames) {
    const path = pathFromRoot(root, filename);
    const [, layer] = path.split("/");
    if (layer !== "domain" && layer !== "features") continue;
    scanned += 1;
    const source = ts.createSourceFile(
      filename,
      readFileSync(filename, "utf8"),
      ts.ScriptTarget.ESNext,
      true,
    );
    const nodes: Array<ts.Node> = [source];
    const collect = (node: ts.Node) => {
      nodes.push(node);
    };
    for (const node of nodes) {
      if (path === "src/domain/option.ts" && isConversion(node)) continue;
      if (isNullishRead(node)) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart());
        failures.push(path + ":" + String(line + 1));
      }
      ts.forEachChild(node, collect);
    }
  }
  assert.ok(scanned > 0, "no core files scanned");
  assert.deepEqual(failures, []);
};

await test("native absence in the core is read only in fromNullishOr", () => {
  const { fileNames } = projectConfig("tsconfig.json");
  checkCoreAbsence(repository, fileNames);
});

await test("core absence check refuses a scan without core files", context => {
  const root = fixtureProject(context, {});
  assert.throws(() => {
    checkCoreAbsence(root, [join(root, "src/facade/index.ts")]);
  }, /no core files/u);
});

await test("core absence check reports a planted undefined", context => {
  const path = "src/domain/planted.ts";
  const root = fixtureProject(context, {
    [path]: "export const x = undefined",
  });
  assert.throws(() => {
    checkCoreAbsence(root, [join(root, path)]);
  }, /src\/domain\/planted\.ts:1/u);
});
