import assert from "node:assert/strict";
import { test } from "node:test";
import { compileText } from "./compiler-fixture.ts";

const file = "test/facade/virtual.ts";
const source = "../../src/facade/";

const prelude = [
  `import { append, posix, win32 } from "${source}index.ts";`,
  "import { append as join, integer, param, parse, pattern, route, safeRender,",
  `  text } from "${source}routes/index.ts";`,
  `import * as Z from "${source}zipper/index.ts";`,
  `import * as F from "${source}fp-ts/zipper/index.ts";`,
  `import * as G from "${source}effect/zipper/index.ts";`,
  'import { Effect } from "effect";',
  'import * as E from "fp-ts/lib/Either.js";',
  'import { pipe } from "fp-ts/lib/function.js";',
  'import type { Exact } from "../../tools/gates/exact.ts";',
  'const a = posix.segment("a");',
  'const leaf = Z.tree("posix", 1);',
  'const files = Z.zipper(Z.tree("posix", 1, [[a, leaf]]));',
  'const userId = param("userId", integer);',
  'const site = Z.zipper(Z.routeTree(1, [["users", Z.routeTree(2, [',
  "  [userId, Z.routeTree(3)]])]]));",
  'const other = Z.tree("win32", 1);',
  "declare const loaded: Z.SafeResult<string, { readonly bad: true }>;",
  "declare class Missing { readonly missing: true }",
  "declare class Disk { readonly disk: true }",
  "declare const read: (size: number) => Effect.Effect<string, Missing, Disk>;",
];

const right = [
  "const down = Z.safeDown(files, a);",
  "if (down.success) { const value: number = Z.extract(down.data); }",
  'const user = Z.safeDown(site, "users");',
  "const one = Z.safeDown(site, userId);",
  "const texts: Exact<ReturnType<typeof toTexts>,",
  '  Z.Zipper<Z.Segment<"posix">, string>> = true;',
  "const toTexts = () => Z.extend(files, here => String(Z.extract(here)));",
  "const edited = Z.edit(files, size => size + 1);",
  "const again = pipe(files, Z.edit((size: number) => size + 1));",
  "const all = Z.safeTraverse(files, () => loaded);",
  "const result: Exact<typeof all, Z.SafeResult<",
  '  Z.Zipper<Z.Segment<"posix">, string>, { readonly bad: true }>> = true;',
  // Effect keeps the error and the service of the step.
  "const effect = G.traverse(files, read, { concurrency: 8 });",
  "const effectType: Exact<typeof effect, Effect.Effect<",
  '  Z.Zipper<Z.Segment<"posix">, string>, Missing, Disk>> = true;',
  "const inPipe = pipe(files, F.down(a), E.map(F.edit(size => size + 1)));",
  'const inSite = pipe(site, F.down("users"), E.chainW(F.down(userId)));',
  "const either = F.traverse(E.Applicative)((size: number) =>",
  '  E.right<"bad", string>(String(size)))(files);',
  "const eitherType: Exact<typeof either, E.Either<",
  '  "bad", Z.Zipper<Z.Segment<"posix">, string>>> = true;',
];

/** The program of the page about types: what a route keeps in a tree. */
const survives = [
  'const typed = route(["users", userId]);',
  'const read7 = parse(typed, "/users/7").path.userId;',
  "const known: Exact<typeof read7, number> = true;",
  "const unknown: Z.Zipper<Z.RouteName, number> = site;",
  "const moved = Z.safeRouteTo(unknown);",
  "if (moved.success) {",
  '  const path = parse(moved.data, "/users/7").path;',
  "  const lost: Exact<(typeof path)[string], unknown> = true;",
  "  const text: string = pattern(moved.data);",
  "  safeRender(moved.data, { path: { anything: true }, query: {} });",
  "}",
  // The alternative: routes that are constants, and a tree that points at them.
  'const settings = join(typed, route(["settings"]));',
  'const menu = Z.map(site, () => ({ title: "Settings", to: settings }));',
  'const kept = parse(Z.extract(menu).to, "/users/7/settings").path.userId;',
  "const stillKnown: Exact<typeof kept, number> = true;",
];

await test("right programs compile", () => {
  assert.deepEqual(compileText([...prelude, ...right].join("\n"), file), []);
});

await test("a route has unknown values only if its way is lost", () => {
  assert.deepEqual(compileText([...prelude, ...survives].join("\n"), file), []);
});

/** One wrong line for each mistake, with the code that the compiler gives. */
const wrong: ReadonlyArray<readonly [line: string, code: number]> = [
  ['Z.safeDown(files, "a");', 2345],
  ['Z.safeDown(files, win32.segment("a"));', 2345],
  ["Z.safeDown(site, a);", 2345],
  ["Z.safeDown(files, userId);", 2345],
  ['Z.safeFollow(files, win32.parse("rel", "file", "a"));', 2345],
  ['Z.safeFollow(files, posix.parse("abs", "file", "/a"));', 2345],
  ["Z.safeFollow(site, posix.file(a));", 2345],
  ["Z.replace(files, other);", 2345],
  ["Z.safeInsert(files, a, other);", 2345],
  ['Z.replace(files, Z.tree("posix", "text"));', 2345],
  ["Z.edit(files, size => String(size));", 2322],
  ['Z.tree("posix", 1, [["a", leaf]]);', 2322],
  ['Z.tree("win32", 1, [[a, other]]);', 2322],
  ['Z.tree("linux", 1);', 2345],
  ["Z.safeRouteTo(files);", 2345],
  ["Z.segments(site);", 2345],
  ["const value: number = Z.safeDown(files, a).data;", 2339],
  ["Z.extract(files.focus);", 2339],
  ['pipe(files, F.down(win32.segment("a")));', 2345],
  ['pipe(files, F.down("a"));', 2345],
  ["Z.safeTraverse(files, size => size + 1);", 2322],
  ["Z.safeSequence(files);", 2345],
];

for (const [line, code] of wrong)
  await test("does not compile: " + line, () => {
    const found = compileText([...prelude, line].join("\n"), file);
    // The compiler can report the name and the tree of one pair, each once.
    const [first, ...others] = found;
    assert.deepEqual(first, { code, line: prelude.length + 1 });
    for (const other of others) assert.deepEqual(other, first);
  });
