import assert from "node:assert/strict";
import { mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { runGate } from "./layer-gate.ts";
import type { Finding } from "./layer-policy.ts";
import { fixtureProject } from "./lint-fixtures.ts";
import { checkLintResults, lintInventory } from "./lint-inventory.ts";

const permitted = {
  domain: ["domain"],
  features: ["domain", "features"],
  format: ["domain", "format"],
  runtime: ["domain", "runtime"],
  program: ["domain", "features", "format", "runtime", "program"],
  facade: ["domain", "features", "format", "program", "facade"],
};
const testPath = "test/domain/example.ts";

const sorted = (findings: ReadonlyArray<Finding>) => {
  const key = (finding: Finding) => JSON.stringify(finding);
  return findings.map(key).sort();
};

await test("test imports obey the approved layer matrix", async context => {
  const files: Record<string, string> = {};
  const expected: Array<Finding> = [];
  for (const [from, allowed] of Object.entries(permitted)) {
    for (const to of Object.keys(permitted)) {
      for (const tree of ["src", "test"]) {
        for (const kind of ["value", "type"]) {
          const special = from === "format" && to === "features";
          const target = `${tree}/${to}/target.ts`;
          const path = `test/${from}/${tree}-${to}-${kind}.ts`;
          const specifier = "../../" + target;
          files[target] = "export type Word = string; export const word = 'a'";
          files[path] =
            kind === "type"
              ? `import type { Word } from "${specifier}"; export type T = Word`
              : `import { word } from "${specifier}"; export { word }`;
          if (!allowed.includes(to) && !(special && kind === "type")) {
            const rule = special ? "type-only-edge" : "forbidden-layer";
            expected.push({ rule, path, target });
          }
        }
      }
    }
  }
  const root = fixtureProject(context, files);
  const result = await runGate(root);
  assert.deepEqual(sorted(result.findings), sorted(expected));
});

const packages = {
  "node_modules/fast-check/package.json": '{"main":"index.js"}',
  "node_modules/fast-check/index.js": "export {}",
  "node_modules/effect/package.json": '{"main":"index.js"}',
  "node_modules/effect/index.js": "export {}",
  "node_modules/effect/sub.js": "export {}",
  "node_modules/other/package.json": '{"main":"index.js"}',
  "node_modules/other/index.js": "export {}",
};

await test("test-only external imports are exact", async context => {
  const files: Record<string, string> = { ...packages };
  const expected: Array<Finding> = [];
  const targets = [
    { specifier: "node:test", target: "node:test", scope: "all" },
    {
      specifier: "node:assert/strict",
      target: "node:assert/strict",
      scope: "all",
    },
    {
      specifier: "fast-check",
      target: "node_modules/fast-check/index.js",
      scope: "all",
    },
    {
      specifier: "effect",
      target: "node_modules/effect/index.js",
      scope: "facade",
    },
    {
      specifier: "effect/sub.js",
      target: "node_modules/effect/sub.js",
      scope: "facade",
    },
    { specifier: "node:fs", target: "node:fs", scope: "none" },
    {
      specifier: "other",
      target: "node_modules/other/index.js",
      scope: "none",
    },
    {
      specifier: "../../node_modules/fast-check/index.js",
      target: "node_modules/fast-check/index.js",
      scope: "none",
    },
  ];
  for (const layer of Object.keys(permitted)) {
    for (const [index, entry] of targets.entries()) {
      const path = `test/${layer}/external-${String(index)}.ts`;
      files[path] = `import "${entry.specifier}"`;
      if (entry.scope !== "all" && entry.scope !== layer) {
        expected.push({ rule: "forbidden-target", path, target: entry.target });
      }
    }
  }
  const result = await runGate(fixtureProject(context, files));
  assert.deepEqual(sorted(result.findings), sorted(expected));
});

await test("source cannot import tests or test packages", async context => {
  const path = "src/domain/example.ts";
  const root = fixtureProject(context, {
    ...packages,
    [testPath]: "export {}",
    [path]:
      'import "../../test/domain/example.ts"\n'
      + 'import "node:test"\nimport "fast-check"',
  });
  const result = await runGate(root);
  const targets = [testPath, "node:test", "node_modules/fast-check/index.js"];
  const findingFor = (target: string) => ({
    rule: "forbidden-target",
    path,
    target,
  });
  assert.deepEqual(sorted(result.findings), sorted(targets.map(findingFor)));
});

const invalidEntries: ReadonlyArray<Finding> = [
  { path: "test/domain/.hidden.ts", rule: "hidden-entry" },
  { path: "test/domain/types.d.ts", rule: "invalid-source-extension" },
  { path: "test/domain/readme.txt", rule: "invalid-source-extension" },
  { path: "test/loose.ts", rule: "outside-layer" },
  { path: "test/unknown/example.ts", rule: "undeclared-layer" },
  { path: "test/domain/tsconfig.json", rule: "invalid-source-extension" },
];
for (const { path, rule } of invalidEntries) {
  await test(`test inventory rejects ${path}`, async context => {
    const root = fixtureProject(context, { [path]: "" });
    const result = await runGate(root);
    const findingPath = rule === "undeclared-layer" ? "test/unknown" : path;
    assert.deepEqual(result.findings, [{ rule, path: findingPath }]);
  });
}

const checkLink = async (context: TestContext, path: string) => {
  const root = fixtureProject(context, { [testPath]: "export {}" }, true);
  symlinkSync(join(root, testPath), join(root, path));
  assert.deepEqual((await runGate(root)).findings, [
    { rule: "symbolic-link", path },
  ]);
};

await test("test links are refused", async context => {
  await checkLink(context, "test/domain/link.ts");
  await checkLink(context, "test/tsconfig.json");
});

await test("empty undeclared test layer is refused", async context => {
  const root = fixtureProject(context, { [testPath]: "export {}" });
  mkdirSync(join(root, "test/unknown"));
  assert.deepEqual((await runGate(root)).findings, [
    { rule: "undeclared-layer", path: "test/unknown" },
  ]);
});

await test("unresolved test imports and cycles are refused", async context => {
  const missing = fixtureProject(context, {
    [testPath]: 'import "./missing.ts"',
  });
  assert.deepEqual((await runGate(missing)).findings, [
    { rule: "unresolved-import", path: testPath, target: "./missing.ts" },
  ]);
  const second = "test/domain/second.ts";
  const cycle = fixtureProject(context, {
    [testPath]: 'import "./second.ts"',
    [second]: 'import "./example.ts"',
  });
  assert.deepEqual(
    sorted((await runGate(cycle)).findings),
    sorted([
      { rule: "import-cycle", path: testPath, target: second },
      { rule: "import-cycle", path: second, target: testPath },
    ]),
  );
});

await test("unreferenced tests are inventoried for the graph and lint", async context => {
  const root = fixtureProject(context, { [testPath]: "export {}" });
  assert.deepEqual(await runGate(root), { findings: [], files: 2, edges: 0 });
  const expected = lintInventory(root);
  assert.deepEqual(
    checkLintResults(expected, [{ file: "src/facade/index.ts", messages: [] }]),
    ["missing result: " + testPath],
  );
});
