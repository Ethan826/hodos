import assert from "node:assert/strict";
import { test } from "node:test";
import { compileText } from "./compiler-fixture.ts";

// A zipper over routes knows its way only as a type. These programs look for a
// type that is false: one that compiles, and says something of a value that is
// not so. The way must stay exact where it can, and get lost everywhere else.

const file = "test/facade/virtual.ts";
const source = "../../src/facade/";

const prelude = [
  "import { append, integer, oneOf, param, parse, pattern, route, safeRender,",
  `  text } from "${source}routes/index.ts";`,
  `import type { LooseRoute } from "${source}routes/index.ts";`,
  `import * as Z from "${source}zipper/index.ts";`,
  'import { pipe } from "effect";',
  'import type { Exact } from "../../tools/gates/exact.ts";',
  'const userId = param("userId", integer);',
  'const post = param("post", text);',
  "type User = typeof userId;",
  "type Post = typeof post;",
  "const leaf = Z.routeTree(3);",
  'const site = Z.zipper(Z.routeTree(1, [["users", Z.routeTree(2, [',
  '  ["me", leaf], [userId, Z.routeTree(2, [["posts", leaf]])]])]]));',
  "type Loose = Z.Zipper<Z.RouteName, number>;",
  "type At<W extends Z.Way, A = number> = Z.RouteZipper<W, A>;",
  "declare const data: <A>(result: Z.SafeResult<A, unknown>) => A;",
  'const users = data(Z.safeDown(site, "users"));',
  "const one = data(Z.safeDown(users, userId));",
  "declare const lost: Loose;",
  "declare const wide: string;",
  "declare const list: ReadonlyArray<Z.NamedTree<Z.RouteName, number>>;",
  'declare const either: "users" | "me";',
  'declare const mixed: "me" | User;',
  "declare const anything: any;",
  "declare const nothing: never;",
  "declare const page: `page-${string}`;",
];

const compile = (lines: ReadonlyArray<string>) =>
  compileText([...prelude, ...lines].join("\n"), file);

/** Lines that ask whether an expression has exactly a type. */
const has = (expression: string, type: string, index: number) => [
  `const value${String(index)} = ${expression};`,
  `const exact${String(index)}: Exact<typeof value${String(index)},`,
  `  ${type}> = true;`,
];

type Row = readonly [expression: string, type: string];
const atUser = 'At<readonly ["users", User]>';
const atUserText = 'At<readonly ["users", User], string>';

const kept: ReadonlyArray<Row> = [
  ["site", "At<readonly []>"],
  ["one", atUser],
  ["data(Z.safeUp(one))", 'At<readonly ["users"]>'],
  ["data(Z.safeUp(data(Z.safeUp(one))))", "At<readonly []>"],
  ["data(Z.safeRemove(one))", 'At<readonly ["users"]>'],
  ["data(Z.safeRename(one, post))", 'At<readonly ["users", Post]>'],
  ['data(Z.safeRename(one, "all"))', 'At<readonly ["users", "all"]>'],
  ['data(Z.safeInsert(one, "new", leaf))', atUser],
  ["Z.edit(one, value => value + 1)", atUser],
  ["pipe(one, Z.edit((value: number) => value + 1))", atUser],
  ["Z.replace(one, leaf)", atUser],
  ["Z.map(one, String)", atUserText],
  ["Z.extend(one, here => String(Z.extract(here)))", atUserText],
  [
    "data(Z.safeTraverse(one, v => ({ success: true, data: String(v) })))",
    atUserText,
  ],
  [
    "data(Z.safeSequence(Z.map(one, (v): Z.SafeResult<number, never> => (\n"
      + "  { success: true, data: v }))))",
    atUser,
  ],
  [
    "data(Z.safeSequence(Z.map(one, v => (\n"
      + "  { success: true, data: v }) as const)))",
    atUser,
  ],
  ["await Z.traverseAsync(one, v => Promise.resolve(String(v)))", atUserText],
  ["await Z.sequenceAsync(Z.map(one, v => Promise.resolve(v)))", atUser],
];

await test("each function keeps or changes the way as it should", () => {
  const lines = kept.flatMap(([expression, type], index) =>
    has(expression, type, index),
  );
  assert.deepEqual(compile(lines), []);
});

await test("the route has the types of its values and its pattern", () => {
  const lines = [
    'const deep = data(Z.safeDown(data(Z.safeDown(one, "posts")), post));',
    "const found = data(Z.safeRouteTo(deep));",
    'const path = parse(found, "/users/7/posts/a").path;',
    "const values: Exact<typeof path,",
    "  { readonly userId: number; readonly post: string }> = true;",
    "const written = pattern(found);",
    "const same: Exact<typeof written, ReturnType<typeof plain>> = true;",
    'const plain = () => pattern(route(["users", userId, "posts", post]));',
    'safeRender(found, { path: { userId: 7, post: "a" } });',
    "const id: Exact<ReturnType<typeof read>, number> = true;",
    "const toUser = data(Z.safeRouteTo(one));",
    'const read = () => parse(toUser, "/users/7").path.userId;',
    "const top = data(Z.safeRouteTo(site));",
    'const slash: "/" = pattern(top);',
    "const longer = append(found, route([], { page: integer }));",
  ];
  assert.deepEqual(compile(lines), []);
});

const loose: ReadonlyArray<string> = [
  "data(Z.safeDown(site, wide))",
  "data(Z.safeDown(site, either))",
  "data(Z.safeDown(users, mixed))",
  "data(Z.safeDown(site, page))",
  "data(Z.safeDown(site, param(wide, integer)))",
  "data(Z.safeDown(site, param(either, integer)))",
  "data(Z.safeRename(one, wide))",
  "data(Z.safeRename(one, either))",
  "data(Z.safeRename(one, mixed))",
  "data(Z.safeUp(data(Z.safeDown(site, wide))))",
  "Z.edit(data(Z.safeDown(site, wide)), v => v)",
];

await test("a name that is not one literal gives no way", () => {
  const lines = loose.flatMap((expression, index) =>
    has(expression, "Loose", index),
  );
  const seen = [
    // A step of `extend` is called at every entry, and children have any name.
    "Z.extend(one, here => {",
    "  const plain: Exact<typeof here, Loose> = true;",
    "  const found = Z.safeRouteTo(here);",
    "  const unknown: Exact<typeof found extends",
    "    Z.SafeResult<infer R, unknown> ? R : never, LooseRoute> = true;",
    "  return plain && unknown;",
    "});",
    "const below = Z.children(one);",
    "const noWay: Exact<typeof below, ReadonlyArray<Loose>> = true;",
    "const byAny = data(Z.safeDown(site, anything));",
    "const alsoLoose: Exact<typeof byAny, Loose> = true;",
    "const byNever = data(Z.safeDown(site, nothing));",
    "const stillLoose: Exact<typeof byNever, Loose> = true;",
  ];
  assert.deepEqual(compile([...lines, ...seen]), []);
});

await test("above the top there is no zipper", () => {
  const lines = [
    "const above = Z.safeUp(site);",
    "if (above.success) { const none: never = above.data; }",
    'const named = Z.safeRename(site, "a");',
    "if (named.success) { const none: never = named.data; }",
    "const gone = Z.safeRemove(site);",
    "if (gone.success) { const none: never = gone.data; }",
  ];
  assert.deepEqual(compile(lines), []);
});

await test("a function over any names or values still compiles", () => {
  const lines = [
    "const total = <N, A>(at: Z.Zipper<N, A>): Z.Zipper<N, string> =>",
    "  Z.map(at, String);",
    "const load = <N, A>(at: Z.Zipper<N, A>): Z.Zipper<N, A> =>",
    "  data(Z.safeTraverse(at, v => ({ success: true, data: v })));",
    'const file = <A>(at: Z.Zipper<Z.Segment<"posix">, A>):',
    '  Z.Zipper<Z.Segment<"posix">, A> => data(Z.safeUp(Z.edit(at, v => v)));',
    "const run = () => total(one);",
    "const plain: Exact<ReturnType<typeof run>, Z.Zipper<Z.RouteName, string>>",
    "  = true;",
    // Two ways at once have to be given up by hand.
    "const both: Loose = Math.random() < 1 ? one : users;",
    'const go = () => data(Z.safeDown(both, "me"));',
    "const moved: Exact<ReturnType<typeof go>, Loose> = true;",
  ];
  assert.deepEqual(compile(lines), []);
});

/** One wrong line for each mistake, with the code that the compiler gives. */
const wrong: ReadonlyArray<readonly [line: string, code: number]> = [
  // Zippers with different ways are different types, in both directions.
  ['const a: At<readonly ["users"]> = one;', 2322],
  ['const a: At<readonly ["users", User | Post]> = one;', 2322],
  ['const a: At<readonly ["users", "me" | User]> = one;', 2322],
  ["const a: At<Z.Way> = one;", 2322],
  ["const a: At<ReadonlyArray<string>> = users;", 2322],
  ["const a: At<readonly [...Z.Way, User]> = one;", 2322],
  [`const a: ${atUser} = data(Z.safeDown(site, wide));`, 2322],
  [`const a: ${atUser} = Z.children(users)[0];`, 2322],
  ["const a: At<readonly []> = Z.zipper(Z.focus(one)) && one;", 2322],
  ['Z.safeDown(Math.random() < 1 ? one : users, "me");', 2345],
  // The type of a result cannot give a way to a zipper that has none.
  ['const a: At<readonly ["users"]> = Z.edit(lost, v => v);', 2322],
  ['const a: At<readonly ["users"]> = data(Z.safeUp(lost));', 2322],
  ['const a: At<readonly ["users"]> = data(Z.safeDown(lost, "users"));', 2322],
  ['const a: At<readonly ["users"]> = Z.extend(lost, () => 1);', 2322],
  ["Z.edit<Z.RouteName, number, (names: Z.Way) => Z.Way>(lost, v => v);", 2345],
  ["const f: (at: Loose) => void = (at: typeof one) => undefined;", 2322],
  // The values of a route.
  ["safeRender(data(Z.safeRouteTo(one)), { path: { userId: '7' } });", 2322],
  ["safeRender(data(Z.safeRouteTo(one)), { path: { user: 7 } });", 2353],
  ["safeRender(data(Z.safeRouteTo(one)), { path: {} });", 2741],
  // A parameter name twice on the way.
  ["Z.safeRouteTo(data(Z.safeDown(one, userId)));", 2345],
  // A second parameter in a list.
  ['Z.routeTree(0, [[userId, leaf], ["me", leaf], [post, leaf]]);', 2322],
  ["Z.safeRouteTree(0, [[userId, leaf], [post, leaf]]);", 2322],
  ["Z.routeTree(0, [[userId, leaf], [userId, leaf]]);", 2322],
  ["Z.routeTree(0, [[userId, leaf], [post, leaf], ...list]);", 2322],
  ["Z.safeRouteTree(0, [[userId, leaf], [post, leaf], ...list]);", 2322],
];

for (const [line, code] of wrong)
  await test("does not compile: " + line, () => {
    const found = compile([line]);
    const [first, ...others] = found;
    assert.deepEqual(first, { code, line: prelude.length + 1 });
    for (const other of others) assert.deepEqual(other, first);
  });

await test("a list that is not written out compiles", () => {
  const lines = [
    "Z.routeTree(0, list);",
    "Z.routeTree(0, [...list, [userId, leaf]]);",
    'Z.routeTree(0, [[userId, leaf], ["me", leaf], ...list]);',
    "Z.routeTree(0, [[mixed, leaf], [post, leaf]]);",
    "const entry = (name: string): Z.NamedTree<Z.RouteName, number> =>",
    "  [name, leaf];",
    'Z.routeTree(0, ["a", "b"].map(entry));',
    'Z.routeTree(0, ["a", "b"].map(',
    "  (name): Z.NamedTree<Z.RouteName, number> => [name, leaf]));",
    'Z.routeTree(0, ["a", "b"].map(name => [name, leaf] as const));',
    "Z.routeTree(0, []);",
    'Z.routeTree(0, [["new", leaf], [param("id", oneOf("a")), leaf]]);',
  ];
  assert.deepEqual(compile(lines), []);
});
