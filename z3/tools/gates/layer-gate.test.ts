import { test } from "node:test";
import {
  checkProject,
  edge,
  packageFiles,
  targetCode,
} from "./layer-gate.fixtures.ts";

// Independent literal oracle for all 36 ordered pairs in docs/architecture.md.
// The Format-to-Features cell is false for a value import.
const valueVerdicts = {
  domain: {
    domain: true,
    features: false,
    format: false,
    runtime: false,
    program: false,
    facade: false,
  },
  features: {
    domain: true,
    features: true,
    format: false,
    runtime: false,
    program: false,
    facade: false,
  },
  format: {
    domain: true,
    features: false,
    format: true,
    runtime: false,
    program: false,
    facade: false,
  },
  runtime: {
    domain: true,
    features: false,
    format: false,
    runtime: true,
    program: false,
    facade: false,
  },
  program: {
    domain: true,
    features: true,
    format: true,
    runtime: true,
    program: true,
    facade: false,
  },
  facade: {
    domain: true,
    features: true,
    format: true,
    runtime: false,
    program: true,
    facade: true,
  },
};

for (const [from, verdicts] of Object.entries(valueVerdicts)) {
  for (const [to, allowed] of Object.entries(verdicts)) {
    await test(`value layer edge ${from} -> ${to}`, async context => {
      const path = `src/${from}/example.ts`;
      const target = `src/${to}/target.ts`;
      const rule =
        from === "format" && to === "features"
          ? "type-only-edge"
          : "forbidden-layer";
      await checkProject(
        context,
        {
          [path]:
            "import { value } from " + `"../${to}/target.js"; export { value }`,
          [target]: targetCode,
        },
        allowed ? [] : [edge(rule, path, target)],
      );
      if (!allowed) {
        await checkProject(
          context,
          {
            [path]:
              'import { value } from "../domain/target.js"; export { value }',
            "src/domain/target.ts": targetCode,
          },
          [],
        );
      }
    });
    await test(`type layer edge ${from} -> ${to}`, async context => {
      const path = `src/${from}/example.ts`;
      const target = `src/${to}/target.ts`;
      const typeAllowed = allowed || (from === "format" && to === "features");
      await checkProject(
        context,
        {
          [path]:
            `import type { T } from "../${to}/target.js"; export type `
            + "Result = T",
          [target]: targetCode,
        },
        typeAllowed ? [] : [edge("forbidden-layer", path, target)],
      );
      if (!typeAllowed) {
        await checkProject(
          context,
          {
            [path]:
              'import type { T } from "../domain/target.js"; export type '
              + "Result = T",
            "src/domain/target.ts": targetCode,
          },
          [],
        );
      }
    });
  }
}

const externalTargets: ReadonlyArray<
  readonly [string, string, string | undefined]
> = [
  ["effect", "node_modules/effect/dist/index.js", undefined],
  ["effect/Combiner", "node_modules/effect/dist/Combiner.js", undefined],
  ["other", "node_modules/other/index.js", undefined],
  ["node:path", "node:path", "runtime"],
  ["path", "path", "runtime"],
];

for (const layer of Object.keys(valueVerdicts)) {
  for (const [specifier, target, permittedLayer] of externalTargets) {
    for (const kind of ["value", "type"]) {
      await test(
        `${kind} import of ` + `${specifier} from ${layer}`,
        async context => {
          const path = `src/${layer}/example.ts`;
          const statement =
            kind === "type"
              ? `import type * as External from "${specifier}"; export type `
                + "Result = typeof External"
              : `import "${specifier}"`;
          const allowed = layer === permittedLayer;
          const packages =
            specifier === "path" || specifier === "node:path"
              ? {}
              : packageFiles;
          await checkProject(
            context,
            { ...packages, [path]: statement },
            allowed ? [] : [edge("forbidden-target", path, target)],
          );
          if (!allowed) {
            const corrected =
              permittedLayer === undefined
                ? {
                    [path]: 'import "../domain/target.js"',
                    "src/domain/target.ts": targetCode,
                  }
                : {
                    ...packages,
                    [`src/${permittedLayer}/example.ts`]: statement,
                  };
            await checkProject(context, corrected, []);
          }
        },
      );
    }
  }
}

await test("only an adapter's own files import the adapter", async context => {
  const adapter = "src/facade/effect/target.ts";
  const inside = "src/facade/effect/index.ts";
  const entry = "src/facade/index.ts";
  await checkProject(
    context,
    { [adapter]: targetCode, [inside]: 'import "./target.js"' },
    [],
  );
  await checkProject(
    context,
    { [adapter]: targetCode, [entry]: 'import "./effect/target.js"' },
    [edge("adapter-import", entry, adapter)],
  );
});
