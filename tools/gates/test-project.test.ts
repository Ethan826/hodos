import assert from "node:assert/strict";
import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ESLint } from "eslint";
import { compileText, projectConfig } from "./compiler-fixture.ts";
import { fixtureProject, repository } from "./lint-fixtures.ts";
import { auditInventory } from "./recursion-audit.ts";
import { checkResults } from "./lint-inventory.ts";
import { pathFromRoot, slashPath } from "./system-path.ts";

await test("the source and test compiler projects have different Node globals", () => {
  const source = projectConfig("tsconfig.json");
  const tests = projectConfig("test/tsconfig.json");
  const testRoot = slashPath(join(repository, "test")) + "/";
  const isTest = (path: string) => path.startsWith(testRoot);
  assert.equal(source.fileNames.some(isTest), false);
  assert.equal(tests.fileNames.some(isTest), true);
  const code = "export const executable = process.execPath";
  const sourceErrors = compileText(
    code,
    "src/domain/virtual.ts",
    "tsconfig.json",
  );
  assert.deepEqual(sourceErrors, [{ code: 2591, line: 1 }]);
  assert.deepEqual(compileText(code, "test/domain/virtual.ts"), []);
});

await test(
  "lint rejects a dropped fast-check assertion and "
    + "accepts its awaited twin",
  async context => {
    const property = "fc.assert(fc.property(fc.nat(), positive))";
    const prelude =
      'import * as fc from "fast-check"\n'
      + "const positive = (value: number) => value >= 0\n";
    const bad = "test/domain/bad.ts";
    const good = "test/domain/good.ts";
    const root = fixtureProject(context, {
      [bad]: prelude + property,
      [good]: prelude + "await " + property,
    });
    symlinkSync(join(repository, "node_modules"), join(root, "node_modules"));
    const eslint = new ESLint({ cwd: root });
    const results = await eslint.lintFiles([bad, good]);
    const describeMessage = (
      message: ESLint.LintResult["messages"][number],
    ) => ({ line: message.line, rule: message.ruleId });
    const describe = (result: ESLint.LintResult) => ({
      file: pathFromRoot(root, result.filePath),
      messages: result.messages.map(describeMessage),
    });
    assert.deepEqual(results.map(describe), [
      {
        file: bad,
        messages: [
          { line: 3, rule: "@typescript-eslint/no-floating-promises" },
        ],
      },
      { file: good, messages: [] },
    ]);
  },
);

await test(
  "recursion scan reconciliation names an " + "omitted source file",
  context => {
    const source = "src/domain/omitted.ts";
    const facade = "src/facade/index.ts";
    const root = fixtureProject(context, {
      [source]: "export {}",
      "test/domain/example.ts": "export {}",
    });
    const expected = auditInventory(root);
    assert.deepEqual(checkResults(expected, [facade]), [
      "missing result: " + source,
    ]);
    assert.deepEqual(checkResults(expected, [facade, source]), []);
  },
);
