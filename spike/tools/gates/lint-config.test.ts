import assert from "node:assert/strict";
import { test } from "node:test";
import type { Linter } from "eslint";
import { adaptConfig, buildLintConfig } from "./lint-config.js";
import { facade, repository } from "./lint-fixtures.ts";
import { checkLintResults, checkResults } from "./lint-inventory.ts";
import { inspectSyntax } from "./source-syntax.ts";

const sourcePair = ["src/domain", "src/runtime"];

await test(
  "triple-slash parser inventory, " + "including leading attributes",
  () => {
    for (const layer of sourcePair) {
      for (const [kind, target] of [
        ["path", "./target.ts"],
        ["lib", "es2022"],
        ["types", "node"],
      ] satisfies Array<[string, string]>) {
        for (const prefix of [
          "",
          'preserve="true" ',
          'resolution-mode="import" ',
        ]) {
          const path = layer + "/reference.ts";
          assert.deepEqual(
            inspectSyntax(
              path,
              `/// <reference ${prefix}${kind}="${target}" />\nexport {}`,
            ).findings,
            [{ rule: "triple-slash-" + kind, path, target }],
          );
          assert.deepEqual(inspectSyntax(path, "export {}").findings, []);
        }
      }
    }
  },
);

await test("lint inventories and warnings fail closed", () => {
  const domainFile = "src/domain/example.ts";
  const expected = [facade, domainFile];
  assert.deepEqual(checkResults(expected, expected), []);
  assert.deepEqual(checkResults(expected, [facade]), [
    "missing result: " + domainFile,
  ]);
  assert.deepEqual(checkResults(expected, [...expected, "extra.ts"]), [
    "extra or duplicate result: extra.ts",
  ]);
  assert.deepEqual(checkResults(expected, []), [
    "empty lint inventory or scan",
    "missing facade: " + facade,
    "missing result: " + facade,
    "missing result: " + domainFile,
  ]);
  assert.deepEqual(checkResults([domainFile], [domainFile]), [
    "missing facade: " + facade,
  ]);
  assert.deepEqual(
    checkLintResults(
      [facade],
      [
        {
          file: facade,
          messages: [
            { severity: 1, line: 1, ruleId: null, message: "warning" },
          ],
        },
      ],
    ),
    [facade + ":1 null (1): warning"],
  );
});

await test("configuration adjustments require exact matches", async () => {
  const config = await buildLintConfig(repository);
  assert.ok(config.length > 0);
  const removedSelectors = [
    "ThrowStatement",
    "MemberExpression[property.name='_tag']",
    "MemberExpression[property.name='length']:not(CallExpression > .callee)",
    // What the one file for promises may use.
    "ForOfStatement",
    "MemberExpression[object.name='Promise']",
    "TSTypeReference[typeName.name='Promise']",
    "AwaitExpression",
    "ArrowFunctionExpression[async=true]",
  ];
  const asyncSelectors = [
    "NewExpression[callee.name='Promise']",
    "MemberExpression[object.name='Promise']",
    "TSTypeReference[typeName.name='Promise']",
    "AwaitExpression",
    "FunctionDeclaration[async=true]",
    "FunctionExpression[async=true]",
    "ArrowFunctionExpression[async=true]",
  ];
  const synthetic = (
    nativeCount: number,
    baseSelectors: Array<string>,
    testSelectors: Array<string>,
  ): Array<Linter.Config> => [
    ...Array.from(
      { length: nativeCount },
      () =>
        ({
          rules: { "no-restricted-properties": "error" },
        }) satisfies Linter.Config,
    ),
    {
      files: ["**/*.ts"],
      rules: {
        "no-restricted-syntax": [
          "error",
          ...baseSelectors.map(selector => ({ selector, message: "fixture" })),
        ],
      },
    },
    {
      files: ["test/**/*.ts"],
      rules: {
        "no-restricted-syntax": [
          "error",
          ...testSelectors.map(selector => ({ selector, message: "fixture" })),
        ],
      },
    },
  ];
  const exactly = (selector: string, selectors: ReadonlyArray<string>) => {
    const isSelector = (item: string) => item === selector;
    const count = String(selectors.filter(isSelector).length);
    return `Expected one ${selector}, got ${count}`;
  };
  assert.ok(
    adaptConfig(synthetic(1, removedSelectors, asyncSelectors), []).length,
  );
  for (const count of [0, 2])
    assert.throws(
      () => adaptConfig(synthetic(count, removedSelectors, asyncSelectors), []),
      /native properties object/,
    );
  for (const selector of removedSelectors) {
    for (const changed of [
      removedSelectors.filter(item => item !== selector),
      [...removedSelectors, selector],
    ]) {
      assert.throws(
        () => adaptConfig(synthetic(1, changed, asyncSelectors), []),
        { name: "Error", message: exactly(selector, changed) },
      );
    }
  }
  for (const selector of asyncSelectors) {
    for (const changed of [
      asyncSelectors.filter(item => item !== selector),
      [...asyncSelectors, selector],
    ]) {
      assert.throws(
        () => adaptConfig(synthetic(1, removedSelectors, changed), []),
        {
          name: "Error",
          message: exactly(selector, changed),
        },
      );
    }
  }
});
