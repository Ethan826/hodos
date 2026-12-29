import assert from "node:assert/strict";
import { mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { runGate } from "./layer-gate.ts";
import type { Pairs } from "./layer-gate.fixtures.ts";
import {
  checkProject,
  domain,
  edge,
  facade,
  project,
  tableText,
  targetCode,
} from "./layer-gate.fixtures.ts";
import type { GraphModule } from "./layer-policy.ts";
import { judgeGraph, parseLayerTable } from "./layer-policy.ts";

await test("unresolved import", async context => {
  const files = { [domain]: 'import "./missing.js"' };
  await checkProject(context, files, [
    edge("unresolved-import", domain, "./missing.js"),
  ]);
  await checkProject(
    context,
    { ...files, "src/domain/missing.ts": targetCode },
    [],
  );
});

await test("cycle within Domain", async context => {
  const first = "src/domain/first.ts";
  const second = "src/domain/second.ts";
  const files = {
    [first]: 'import "./second.js"',
    [second]: 'import "./first.js"',
  };
  await checkProject(context, files, [
    edge("import-cycle", first, second),
    edge("import-cycle", second, first),
  ]);
  await checkProject(context, { ...files, [second]: "export {}" }, []);
});

for (const [path, rule] of [
  ["src/domain/readme.txt", "invalid-source-extension"],
  ["src/domain/target.js", "invalid-source-extension"],
  ["src/domain/types.d.ts", "invalid-source-extension"],
  ["src/domain/.hidden.ts", "hidden-entry"],
  ["src/loose.ts", "outside-layer"],
  ["src/unknown/target.ts", "undeclared-layer"],
] satisfies Pairs) {
  await test(`illegal source entry ${path}`, async context => {
    const findingPath = rule === "undeclared-layer" ? "src/unknown" : path;
    await checkProject(context, { [path]: "export {}" }, [
      { rule, path: findingPath },
    ]);
    await checkProject(context, { [domain]: "export {}" }, []);
  });
}

await test("an empty undeclared layer fails", async context => {
  await checkProject(
    context,
    {},
    [{ rule: "undeclared-layer", path: "src/unknown" }],
    {
      setup: root => {
        mkdirSync(join(root, "src/unknown"));
      },
    },
  );
  await checkProject(context, {}, [], {
    setup: root => {
      mkdirSync(join(root, "src/domain"));
    },
  });
});

for (const [path, destination] of [
  ["src/facade/link.ts", "src/facade/index.ts"],
  ["src/facade/link-directory", "src/facade"],
  ["src/facade/.DS_Store", "src/facade/index.ts"],
  ["src/domain", "src/facade"],
] satisfies Pairs) {
  await test(`symbolic link ${path}`, async context => {
    await checkProject(context, {}, [{ rule: "symbolic-link", path }], {
      setup: root => {
        symlinkSync(join(root, destination), join(root, path));
      },
    });
    await checkProject(context, {}, []);
  });
}

await test("regular Finder files are ignored", async context => {
  await checkProject(
    context,
    {
      "src/.DS_Store": "",
      "src/domain/.DS_Store": "",
      "test/.DS_Store": "",
    },
    [],
  );
});

await test("a directory named .DS_Store fails", async context => {
  await checkProject(
    context,
    {},
    [{ rule: "hidden-entry", path: "src/facade/.DS_Store" }],
    {
      setup: root => {
        mkdirSync(join(root, "src/facade/.DS_Store"));
      },
    },
  );
  await checkProject(context, { "src/facade/.DS_Store": "" }, []);
});

await test("hidden directory fails even if empty", async context => {
  await checkProject(
    context,
    {},
    [{ rule: "hidden-entry", path: "src/facade/.hidden" }],
    {
      setup: root => {
        mkdirSync(join(root, "src/facade/.hidden"));
      },
    },
  );
  await checkProject(context, {}, []);
});

await test(
  "layer-local tests and their " + "compiler project are admitted",
  async context => {
    const path = "test/domain/example.ts";
    const root = project(context, { [path]: "", "test/tsconfig.json": "{}" });
    assert.deepEqual(await runGate(root), { findings: [], files: 2, edges: 0 });
    await checkProject(context, { "test/example.ts": "" }, [
      { rule: "outside-layer", path: "test/example.ts" },
    ]);
  },
);

await test("missing facade and empty inventory", async context => {
  await checkProject(
    context,
    { [domain]: "export {}" },
    [{ rule: "missing-facade", path: facade }],
    { omitFacade: true },
  );
  await checkProject(
    context,
    {},
    [
      { rule: "empty-inventory", path: "src" },
      { rule: "missing-facade", path: facade },
    ],
    { omitFacade: true },
  );
  await checkProject(
    context,
    { "test/domain/example.ts": "export {}" },
    [
      { rule: "empty-inventory", path: "src" },
      { rule: "missing-facade", path: facade },
    ],
    { omitFacade: true },
  );
  await checkProject(context, { [domain]: "export {}" }, []);
  await checkProject(context, {}, []);
});

await test("pure policy checks equality of inventory and graph", () => {
  const table = parseLayerTable(tableText);
  assert.ok(table);
  const inventory = new Map([
    [facade, "facade"],
    [domain, "domain"],
  ]);
  const facadeModule: GraphModule = { source: facade, dependencies: [] };
  const domainModule: GraphModule = { source: domain, dependencies: [] };
  const extraModule: GraphModule = {
    source: "src/domain/extra.ts",
    dependencies: [],
  };
  const complete = [facadeModule, domainModule];
  assert.deepEqual(judgeGraph(table, inventory, [facadeModule]), [
    { rule: "missing-from-graph", path: domain },
  ]);
  assert.deepEqual(judgeGraph(table, inventory, [...complete, extraModule]), [
    { rule: "extra-in-graph", path: extraModule.source },
  ]);
  assert.deepEqual(judgeGraph(table, inventory, []), [
    { rule: "missing-from-graph", path: facade },
    { rule: "missing-from-graph", path: domain },
  ]);
  assert.deepEqual(judgeGraph(table, inventory, [domainModule]), [
    { rule: "missing-from-graph", path: facade },
  ]);
  assert.deepEqual(judgeGraph(table, inventory, complete), []);
});

const validTable = {
  domain: [],
  features: ["domain"],
  format: ["domain", "features"],
  runtime: ["domain"],
  program: ["domain", "features", "format", "runtime"],
  facade: ["domain", "features", "format", "program"],
};

for (const [name, table] of [
  ["unknown layer key", JSON.stringify({ ...validTable, unknown: [] })],
  ["unknown target", JSON.stringify({ ...validTable, domain: ["unknown"] })],
  [
    "missing layer",
    JSON.stringify({
      domain: [],
      features: [],
      format: [],
      runtime: [],
      facade: [],
    }),
  ],
  [
    "duplicate entry",
    JSON.stringify({ ...validTable, features: ["domain", "domain"] }),
  ],
  ["non-array value", JSON.stringify({ ...validTable, domain: "domain" })],
  ["non-string target", JSON.stringify({ ...validTable, runtime: [123] })],
  ["invalid JSON", "{"],
] satisfies Pairs) {
  await test(`invalid layer table: ${name}`, async context => {
    await checkProject(
      context,
      {},
      [{ rule: "invalid-layer-table", path: "architecture.layers.json" }],
      { table },
    );
    await checkProject(context, {}, [], { table: JSON.stringify(validTable) });
  });
}
