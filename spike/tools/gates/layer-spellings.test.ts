import assert from "node:assert/strict";
import { test } from "node:test";
import { runGate } from "./layer-gate.ts";
import type { Pairs } from "./layer-gate.fixtures.ts";
import {
  checkProject,
  domain,
  edge,
  facade,
  features,
  format,
  packageFiles,
  project,
  targetCode,
} from "./layer-gate.fixtures.ts";

const featureSpecifier = "../features/target.js";
const typeSpellings = [
  `import type { T } from "${featureSpecifier}"; export type Result = T`,
  `export type { T } from "${featureSpecifier}"`,
  `export type * from "${featureSpecifier}"`,
  `export type Result = import("${featureSpecifier}").T`,
];
for (const statement of typeSpellings) {
  await test(`Format accepts ${statement}`, async context => {
    await checkProject(
      context,
      { [format]: statement, [features]: targetCode },
      [],
    );
    await checkProject(
      context,
      {
        [format]: statement + `; import "${featureSpecifier}"`,
        [features]: targetCode,
      },
      [edge("type-only-edge", format, features)],
    );
  });
}

await test(
  "type expression followed by literal dynamic import of the "
    + "same Features module",
  async context => {
    await checkProject(
      context,
      {
        [format]:
          `export type Result = import("${featureSpecifier}").T; void `
          + `import("${featureSpecifier}")`,
        [features]: targetCode,
      },
      [edge("type-only-edge", format, features)],
    );
    await checkProject(
      context,
      {
        [format]: `export type Result = import("${featureSpecifier}").T`,
        [features]: targetCode,
      },
      [],
    );
  },
);

for (const [statement, corrected] of [
  [
    'import { type T } from "./target.js"',
    'import type { T } from "./target.js"',
  ],
  [
    'import { type T as Alias, type T } from "./target.js"',
    'import type { T as Alias, T } from "./target.js"',
  ],
  [
    'export { type T } from "./target.js"',
    'export type { T } from "./target.js"',
  ],
  [
    'export { type T as Alias, type T } from "./target.js"',
    'export type { T as Alias, T } from "./target.js"',
  ],
] satisfies Pairs) {
  await test(`refuse ${statement}`, async context => {
    await checkProject(
      context,
      { [domain]: statement, "src/domain/target.ts": targetCode },
      [edge("inline-type-only", domain, "./target.js")],
    );
    await checkProject(
      context,
      { [domain]: corrected, "src/domain/target.ts": targetCode },
      [],
    );
  });
}

await test(
  "allow an all-inline type " + "export of a local binding",
  async context => {
    await checkProject(
      context,
      { [domain]: "type T = string; export { type T }" },
      [],
    );
    await checkProject(
      context,
      { [domain]: "type T = string; export type { T }" },
      [],
    );
  },
);

await test(
  "inline types mixed with value specifiers are allowed on value " + "edges",
  async context => {
    for (const statement of [
      'import { value, type T } from "./target.js"',
      'export { value, type T } from "./target.js"',
      'import value, { type T } from "./target.js"',
    ]) {
      await checkProject(
        context,
        { [domain]: statement, "src/domain/target.ts": targetCode },
        [],
      );
    }
  },
);

for (const statement of [
  `import value, { type T } from "${featureSpecifier}"`,
  `import {} from "${featureSpecifier}"`,
  `export {} from "${featureSpecifier}"`,
]) {
  await test(
    "runtime edge disguised " + `as type-only: ${statement}`,
    async context => {
      await checkProject(
        context,
        { [format]: statement, [features]: targetCode },
        [edge("type-only-edge", format, features)],
      );
      await checkProject(
        context,
        {
          [format]: `import type { T } from "${featureSpecifier}"`,
          [features]: targetCode,
        },
        [],
      );
    },
  );
}

for (const statement of [
  'import "../facade/index.js"',
  'import type { T } from "../facade/index.js"',
  'export type Result = import("../facade/index.js").T',
  'export { value } from "../facade/index.js"',
  'void import("../facade/index.js")',
  'import index = require("../facade/index.js")',
  'import "../../src/domain/../facade/index.js"',
]) {
  await test(`Domain cannot use Facade via ${statement}`, async context => {
    await checkProject(context, { [domain]: statement }, [
      edge("forbidden-layer", domain, facade),
    ]);
    await checkProject(
      context,
      {
        [domain]: statement.replaceAll("facade/index", "domain/target"),
        "src/domain/target.ts": targetCode,
      },
      [],
    );
  });
}

await test("comments and strings are not imports", async context => {
  const root = project(context, {
    [domain]:
      '// import "../facade/index.js"\nexport const text = \'import '
      + '"../facade/index.js"\'',
  });
  assert.deepEqual(await runGate(root), { findings: [], files: 2, edges: 0 });
});

for (const [specifier, target, code] of [
  ["../../tools/target.js", "tools/target.ts", targetCode],
  ["../../package.json", "package.json", '{"name":"fixture","type":"module"}'],
  [
    "../../node_modules/effect/dist/index.js",
    "node_modules/effect/dist/index.js",
    "export const value = 1",
  ],
] satisfies Array<[string, string, string]>) {
  await test(
    "relative import outside " + `inventory: ${specifier}`,
    async context => {
      const path = "src/facade/example.ts";
      await checkProject(
        context,
        { ...packageFiles, [path]: `import "${specifier}"`, [target]: code },
        [edge("forbidden-target", path, target)],
      );
      await checkProject(
        context,
        {
          [path]: 'import "../domain/target.js"',
          "src/domain/target.ts": targetCode,
        },
        [],
      );
    },
  );
}
