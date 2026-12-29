import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import {
  addPeers,
  install,
  pack,
  run,
  stagePackage,
} from "./package.fixtures.ts";
import { slashPath } from "./system-path.ts";

const resolutions = [
  {
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
  },
  {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  },
];

/** What the compiler says of a program, the library's own files included. */
const problemsOf = (
  file: string,
  lines: ReadonlyArray<string>,
  resolution: ts.CompilerOptions,
) => {
  writeFileSync(file, lines.join("\n") + "\n");
  const program = ts.createProgram([file], {
    ...resolution,
    target: ts.ScriptTarget.ES2022,
    lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
    types: [],
    strict: true,
    noEmit: true,
    skipLibCheck: false,
  });
  return ts
    .getPreEmitDiagnostics(program)
    .filter(({ file: source }) => {
      const path = slashPath(source?.fileName ?? "");
      return !/node_modules\/(?!hodos-path)/.test(path);
    })
    .map(({ messageText }) =>
      ts.flattenDiagnosticMessageText(messageText, " "),
    );
};

/** The other entries. Each may use fp-ts, or not. */
const others = [
  "hodos-path",
  "hodos-path/zipper",
  "hodos-path/routes",
  "hodos-path/fp-ts",
  "hodos-path/fp-ts/routes",
  "hodos-path/effect/zipper",
  "hodos-path/neverthrow/zipper",
];

const listed = (entry: string, answer: boolean) => [
  `import * as library from "${entry}";`,
  'import type { URItoKind2 } from "fp-ts/HKT.js";',
  'import type { Either } from "fp-ts/lib/Either.js";',
  "export const either: Either<string, number> | undefined = undefined;",
  'type Has<Name> = Name extends keyof URItoKind2<"e", "a"> ? true : false;',
  'export const control: Has<"Either"> = true;',
  `export const zipper: Has<"hodos-path/Zipper"> = ${String(answer)};`,
  "export { library };",
];

const zipperLines = [
  'import { posix } from "hodos-path";',
  'import { integer, param, parse } from "hodos-path/routes";',
  "import { extract, map, routeTree, safeDown, safeRouteTo, traverseAsync,",
  '  tree, zipper } from "hodos-path/zipper";',
  'const file = [posix.segment("a"), tree("posix", 7)] as const;',
  'const files = zipper(tree("posix", 1, [file]));',
  "const double = (size: number) => Promise.resolve(size * 2);",
  "const doubled = await traverseAsync(files, double);",
  "console.log(extract(map(doubled, String)));",
  'const userId = param("userId", integer);',
  "const site = zipper(routeTree(0, [[userId, routeTree(1)]]));",
  "const user = safeDown(site, userId);",
  "const found = user.success && safeRouteTo(user.data);",
  'const read = found && found.success && parse(found.data, "/7");',
  "if (read) console.log(read.path.userId + 1);",
];

await test("the packed entries for zippers", async context => {
  const archive = pack(stagePackage(context));
  const alone = install(context, archive);
  const withPeers = install(context, archive);
  addPeers(withPeers);

  await context.test("the plain entry runs without a library", () => {
    const { outputText } = ts.transpileModule(zipperLines.join("\n"), {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
    });
    writeFileSync(join(alone, "zippers.mjs"), outputText);
    for (const runtime of [process.execPath, "bun"])
      assert.equal(run(runtime, ["zippers.mjs"], alone), "2\n8\n");
  });

  for (const resolution of resolutions) {
    const name = ts.ModuleResolutionKind[resolution.moduleResolution];
    await context.test(`${name}: the plain entry needs no fp-ts`, () => {
      const file = slashPath(join(alone, "zippers.mts"));
      assert.deepEqual(problemsOf(file, zipperLines, resolution), []);
      const wrong = [...zipperLines, 'safeDown(files, "a");'];
      assert.equal(problemsOf(file, wrong, resolution).length, 1);
    });

    await context.test(`${name}: one entry registers with fp-ts`, () => {
      const file = slashPath(join(withPeers, "listed.mts"));
      const own = listed("hodos-path/fp-ts/zipper", true);
      assert.deepEqual(problemsOf(file, own, resolution), []);
      for (const entry of others)
        assert.deepEqual(
          problemsOf(file, listed(entry, false), resolution),
          [],
          entry,
        );
      // The control: the question has another answer for the one entry.
      const wrong = listed("hodos-path/fp-ts/zipper", false);
      assert.equal(problemsOf(file, wrong, resolution).length, 1);
    });
  }
});
