import { test } from "node:test";
import {
  checkProject,
  edge,
  packageFiles,
  targetCode,
} from "./layer-gate.fixtures.ts";

const adapters = [
  ["effect", "node_modules/effect/dist/index.js"],
  ["fp-ts", "node_modules/fp-ts/index.js"],
  ["neverthrow", "node_modules/neverthrow/index.js"],
] as const;

const imports = {
  value: (specifier: string) => `import "${specifier}"`,
  type: (specifier: string) =>
    `import type * as External from "${specifier}";`
    + " export type Imported = typeof External",
};

for (const [kind, statement] of Object.entries(imports)) {
  for (const [adapter, packagePath] of adapters) {
    for (const [caller] of adapters) {
      const path = `src/facade/${caller}/example.ts`;
      const allowed = caller === adapter;
      await test(`${caller} ${kind} import of package ${adapter}`, context =>
        checkProject(
          context,
          { ...packageFiles, [path]: statement(adapter) },
          allowed ? [] : [edge("forbidden-target", path, packagePath)],
        ));
    }
    const target = `src/facade/${adapter}/target.ts`;
    await test(`main ${kind} import of adapter ${adapter}`, context =>
      checkProject(
        context,
        {
          [target]: targetCode,
          "src/facade/index.ts": statement(`./${adapter}/target.js`),
        },
        [edge("adapter-import", "src/facade/index.ts", target)],
      ));
    for (const [caller] of adapters) {
      const path = `src/facade/${caller}/example.ts`;
      const allowed = caller === adapter;
      await test(`${caller} ${kind} import of adapter ${adapter}`, context =>
        checkProject(
          context,
          {
            [target]: targetCode,
            [path]: statement(`../${adapter}/target.js`),
          },
          allowed ? [] : [edge("adapter-import", path, target)],
        ));
    }
  }
}
