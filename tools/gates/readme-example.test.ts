import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import { compileText } from "./compiler-fixture.ts";
import { repository } from "./lint-fixtures.ts";

/** The README may read a tag only as a direct switch discriminant. */
const forbiddenTagReads = (example: string): ReadonlyArray<number> => {
  const source = ts.createSourceFile(
    "readme-example.ts",
    example,
    ts.ScriptTarget.ES2022,
    true,
  );
  const nodes: Array<ts.Node> = [source];
  const lines: Array<number> = [];
  const collect = (node: ts.Node): void => {
    nodes.push(node);
  };
  for (const node of nodes) {
    if (forbiddenTagRead(node)) {
      const position = source.getLineAndCharacterOfPosition(node.getStart());
      lines.push(position.line + 1);
    }
    ts.forEachChild(node, collect);
  }
  const byLine = (first: number, second: number) => first - second;
  return lines.sort(byLine);
};

const isTagName = (node: ts.Node): boolean => {
  const name = ts.isComputedPropertyName(node) ? node.expression : node;
  return (
    (ts.isIdentifier(name) || ts.isStringLiteralLike(name))
    && name.text === "_tag"
  );
};

const isSwitchDiscriminant = (node: ts.PropertyAccessExpression): boolean => {
  if (ts.isPropertyAccessChain(node)) return false;
  let expression: ts.Node = node;
  while (ts.isParenthesizedExpression(expression.parent)) {
    expression = expression.parent;
  }
  const parent = expression.parent;
  return ts.isSwitchStatement(parent) && parent.expression === expression;
};

/** Object literals on the left of assignments are destructuring patterns. */
const isAssignmentPattern = (node: ts.Node): boolean => {
  let current = node;
  while (!ts.isSourceFile(current)) {
    const parent = current.parent;
    if (ts.isBinaryExpression(parent)) {
      return (
        parent.left === current
        && parent.operatorToken.kind === ts.SyntaxKind.EqualsToken
      );
    }
    if (ts.isForOfStatement(parent) || ts.isForInStatement(parent)) {
      return parent.initializer === current;
    }
    if (!isPatternContainer(parent, current)) return false;
    current = parent;
  }
  return false;
};

const isPatternContainer = (parent: ts.Node, child: ts.Node): boolean =>
  ts.isParenthesizedExpression(parent)
  || ts.isArrayLiteralExpression(parent)
  || ts.isObjectLiteralExpression(parent)
  || (ts.isPropertyAssignment(parent) && parent.initializer === child)
  || ts.isSpreadElement(parent)
  || ts.isSpreadAssignment(parent);

const forbiddenTagRead = (node: ts.Node): boolean => {
  if (ts.isPropertyAccessExpression(node)) {
    return isTagName(node.name) && !isSwitchDiscriminant(node);
  }
  if (ts.isElementAccessExpression(node)) {
    return isTagName(node.argumentExpression);
  }
  if (ts.isBindingElement(node) && ts.isObjectBindingPattern(node.parent)) {
    return isTagName(node.propertyName ?? node.name);
  }
  if (ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node)) {
    return isTagName(node.name) && isAssignmentPattern(node.parent);
  }
  return false;
};

const readme = readFileSync(join(repository, "README.md"), "utf8");
const examples = [...readme.matchAll(/^```ts\n([\s\S]*?)^```$/gm)];
const withOutputs = [
  ...readme.matchAll(/^```ts\n([\s\S]*?)^```\n\n```text\n([\s\S]*?)^```$/gm),
];

await test("every README TypeScript example has a text output", () => {
  assert.ok(examples.length > 0);
  assert.deepEqual(
    withOutputs.map(match => match[1]),
    examples.map(match => match[1]),
  );
});

for (const [index, match] of withOutputs.entries()) {
  await test(
    "README TypeScript example "
      + String(index + 1)
      + " compiles and prints its output",
    () => {
      const [, example, output] = match;
      assert.ok(example !== undefined && example.length > 0);
      assert.ok(output !== undefined);
      assert.deepEqual(forbiddenTagReads(example), []);
      assert.deepEqual(compileText(example, "readme-example.ts"), []);
      const javascript = ts.transpile(example, {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      });
      const result = spawnSync(
        process.execPath,
        ["--input-type=module", "--eval", javascript],
        { cwd: repository, encoding: "utf8" },
      );
      assert.equal(result.error, undefined);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout, output);
    },
  );
}

const tagReadControls = [
  { title: "member read", code: "const tag = result._tag" },
  {
    title: "nested discriminant",
    code: 'switch (result._tag === "Success") {}',
  },
  { title: "optional read", code: "switch (result?._tag) {}" },
  { title: "computed read", code: 'switch (result["_tag"]) {}' },
  { title: "template read", code: "const tag = result[`_tag`]" },
  { title: "destructuring", code: "const { _tag: tag } = result" },
  { title: "computed destructuring", code: 'const { ["_tag"]: tag } = result' },
  { title: "assignment destructuring", code: "({ _tag: tag } = result)" },
];

for (const { title, code } of tagReadControls) {
  await test("README syntax rejects " + title, () => {
    assert.deepEqual(forbiddenTagReads(code), [1]);
  });
}

await test(
  "README syntax permits a switch discriminant and " + "tag declarations",
  () => {
    const code = [
      'const result = { _tag: "Success" }',
      'switch (result._tag) { case "Success": break }',
    ].join("\n");
    assert.deepEqual(forbiddenTagReads(code), []);
  },
);
