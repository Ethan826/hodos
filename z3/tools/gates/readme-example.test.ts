import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import ts from "typescript";
import { projectConfig } from "./compiler-fixture.ts";
import { repository } from "./lint-fixtures.ts";
import { run, stagePackage } from "./package.fixtures.ts";
import { slashPath } from "./system-path.ts";

const runFile = promisify(execFile);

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

interface Example {
  readonly title: string;
  readonly filename: string;
  readonly code: string;
  readonly output: string;
}

const pages = [
  "README.md",
  "docs/examples.md",
  "docs/adapters.md",
  "docs/laws.md",
  "docs/routes.md",
];
const examplePattern = /^```ts\n([\s\S]*?)^```$/gm;
const withOutputPattern =
  /^```ts\n([\s\S]*?)^```\n\n```text\n([\s\S]*?)^```$/gm;
const timeout = 60_000;

const pageText = (page: string): string =>
  readFileSync(join(repository, page), "utf8");

const examplesIn = (page: string, pageIndex: number): ReadonlyArray<Example> =>
  [...pageText(page).matchAll(withOutputPattern)].map((match, index) => {
    const [, code, output] = match;
    assert.ok(code !== undefined && code.length > 0);
    assert.ok(output !== undefined);
    const title = `${page} example ${String(index + 1)}`;
    const filename = `try-${String(pageIndex)}-${String(index)}.ts`;
    return { title, filename, code, output };
  });

const examples = pages.flatMap(examplesIn);

for (const page of pages) {
  await test("every TypeScript example has a text output: " + page, () => {
    const inPage = [...pageText(page).matchAll(examplePattern)];
    const withOutputs = [...pageText(page).matchAll(withOutputPattern)];
    assert.ok(inPage.length > 0);
    assert.deepEqual(
      withOutputs.map(match => match[1]),
      inPage.map(match => match[1]),
    );
  });
}

/** Describes every problem that the compiler finds, in any file. */
const compilerProblems = (
  files: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  const { options } = projectConfig("test/tsconfig.json");
  const describe = ({ file, start, messageText }: ts.Diagnostic): string => {
    const message = ts.flattenDiagnosticMessageText(messageText, "\n");
    if (file === undefined || start === undefined) return message;
    const { line } = file.getLineAndCharacterOfPosition(start);
    return `${file.fileName}:${String(line + 1)} ${message}`;
  };
  return ts
    .getPreEmitDiagnostics(ts.createProgram(files, options))
    .map(describe);
};

/**
 * Builds a copy of the repository and does there what the README tells its
 * reader to do. Node and TypeScript then find `hodos-path` by its name.
 */
await test("examples run in a built copy", async context => {
  const checkout = realpathSync.native(stagePackage(context));
  run("bun", ["run", "build"], checkout);
  for (const { filename, code } of examples) {
    writeFileSync(join(checkout, filename), code);
  }

  await context.test("every example compiles", () => {
    const fileOf = ({ filename }: Example) =>
      slashPath(join(checkout, filename));
    assert.deepEqual(compilerProblems(examples.map(fileOf)), []);
  });

  await context.test("outputs", { concurrency: 4 }, async outputs => {
    const checkOutput = ({ title, filename, code, output }: Example) =>
      outputs.test(title + " prints its output", async () => {
        assert.deepEqual(forbiddenTagReads(code), []);
        const options = { cwd: checkout, timeout };
        const child = await runFile(process.execPath, [filename], options);
        assert.equal(child.stdout, output);
      });
    await Promise.all(examples.map(checkOutput));
  });
});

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
