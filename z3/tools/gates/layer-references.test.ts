import { test } from "node:test";
import {
  checkProject,
  domain,
  edge,
  targetCode,
} from "./layer-gate.fixtures.ts";

await test(
  "triple-slash path references " + "are forbidden even within a layer",
  async context => {
    await checkProject(
      context,
      {
        [domain]: '/// <reference path="./target.ts" />\nexport {}',
        "src/domain/target.ts": targetCode,
      },
      [edge("triple-slash-path", domain, "./target.ts")],
    );
    await checkProject(
      context,
      {
        [domain]: 'import type { T } from "./target.js"',
        "src/domain/target.ts": targetCode,
      },
      [],
    );
  },
);

for (const layer of ["domain", "runtime"]) {
  for (const [kind, target] of [
    ["lib", "es2022"],
    ["types", "node"],
  ] satisfies Array<[string, string]>) {
    for (const prefix of [
      "",
      'preserve="true" ',
      'resolution-mode="import" ',
    ]) {
      await test(
        `${layer} refuses triple-slash ` + `${prefix}${kind} references`,
        async context => {
          const path = `src/${layer}/reference.ts`;
          const expected = [edge("triple-slash-" + kind, path, target)];
          if (kind === "types")
            expected.push(edge("unresolved-import", path, target));
          await checkProject(
            context,
            {
              [path]:
                "/// <reference "
                + `${prefix}${kind}="${target}" />\nexport {}`,
            },
            expected,
          );
          await checkProject(context, { [path]: "export {}" }, []);
        },
      );
    }
  }
}
