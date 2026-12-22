import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { relative, sep } from "node:path"
import { test } from "node:test"
import ts from "typescript"
import { projectConfig } from "./compiler-fixture.ts"
import { repository } from "./lint-fixtures.ts"

/** Only the native-value conversion may consume nullish values. */
const isConversion = (node: ts.Node) => {
  if (!ts.isVariableDeclaration(node)) return false
  return ts.isIdentifier(node.name) && node.name.text === "fromNullishOr"
}

const isNullishRead = (node: ts.Node) =>
  (ts.isIdentifier(node) && node.text === "undefined")
  || node.kind === ts.SyntaxKind.UndefinedKeyword
  || (ts.isBinaryExpression(node)
    && node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)

await test("native absence in the core is read only in fromNullishOr", () => {
  const { fileNames } = projectConfig("tsconfig.json")
  const failures: Array<string> = []
  for (const filename of fileNames) {
    const path = relative(repository, filename)
    const [, layer] = path.split(sep)
    if (layer !== "domain" && layer !== "features") continue
    const source = ts.createSourceFile(filename, readFileSync(filename, "utf8"),
      ts.ScriptTarget.ESNext, true)
    const nodes: Array<ts.Node> = [source]
    const collect = (node: ts.Node) => { nodes.push(node) }
    for (const node of nodes) {
      if (path === ["src", "domain", "option.ts"].join(sep)
        && isConversion(node)) continue
      if (isNullishRead(node)) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart())
        failures.push(path + ":" + String(line + 1))
      }
      ts.forEachChild(node, collect)
    }
  }
  assert.deepEqual(failures, [])
})
