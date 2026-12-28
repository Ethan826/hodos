import assert from "node:assert/strict";
import { test } from "node:test";
import { compileText } from "./compiler-fixture.ts";
import { file, prelude } from "./route-url.fixtures.ts";

const project = "test/tsconfig.json";

/** Programs differ in this option, and the types must not. */
const modes = [true, false].map(exactOptionalPropertyTypes => ({
  exactOptionalPropertyTypes,
}));

/** A route in TypeScript, and the exact type of the URLs that it writes. */
const types: ReadonlyArray<readonly [route: string, url: string]> = [
  // The path.
  ["route([])", '"/"'],
  ['route(["about"])', '"/about"'],
  ['route(["a.b-c_d~0"])', '"/a.b-c_d~0"'],
  ['route(["users", param("id", integer)])', "`/users/${number}`"],
  ['route(["users", param("id", text), "x"])', "`/users/${string}/x`"],
  ['route([param("on", boolean)])', '"/true" | "/false"'],
  ['route([param("tab", oneOf("edit", "view"))])', '"/edit" | "/view"'],
  ['route([param("at", instant)])', "`/${string}`"],
  // Listed numbers and booleans have the texts that `String` gives.
  [
    'route([param("size", oneOf(10, -2.5, 1e-7))])',
    '"/10" | "/-2.5" | "/1e-7"',
  ],
  ['route([param("n", oneOf(0, -0))])', '"/0"'],
  ['route([param("on", oneOf(true))])', '"/true"'],
  // `1e+21` is written `1e%2B21`.
  ['route([param("n", oneOf(1, 1e21))])', "`/${string}`"],
  ['route([param("n", oneOf({} as number))])', "`/${string}`"],
  // The comma of a pair is written `%2C`.
  ['route([param("in", pair(integer, integer))])', "`/${string}`"],
  // A wrapped conversion writes what the one inside writes.
  ['route(["u", param("id", userId)])', "`/u/${number}`"],
  [
    'route([param("tab", pipe(oneOf("a", "b"), transform({ '
      + "read: tab => ({ success: true, data: { tab } }), "
      + 'write: (at: { tab: "a" | "b" }) => at.tab })))])',
    '"/a" | "/b"',
  ],
  // The slash at the end. The path `/` has no second one.
  ['withTrailingSlash(route(["about"]))', '"/about/"'],
  ["withTrailingSlash(route([]))", '"/"'],
  ['withTrailingSlash(route(["a"], { q: text }))', "`/a/?${string}`"],
  // The query. Its `?` is certain only if a value is required.
  ['route(["s"])', '"/s"'],
  ['withoutQuery(route(["s"], { q: text }))', '"/s"'],
  ['append(route(["s"]), route(["t"]))', '"/s/t"'],
  // A type can hide what a query has. `{}` is also the type of an empty one.
  ['route(["s"], {})', '"/s" | `/s?${string}`'],
  ['route(["s"], {} as object)', '"/s" | `/s?${string}`'],
  [
    'append(route(["s"]), route(["t"], {} as object))',
    '"/s/t" | `/s/t?${string}`',
  ],
  [
    'append(route(["s"], {} as object), route(["t"]))',
    '"/s/t" | `/s/t?${string}`',
  ],
  // A type can also hide the slash at the end.
  ['{} as Route<readonly ["s"], NoQuery>', '"/s" | "/s/"'],
  ["{} as Route<readonly [], NoQuery>", '"/"'],
  [
    'append(route(["s"]), {} as Route<readonly ["t"], NoQuery>)',
    '"/s/t" | "/s/t/"',
  ],
  ['withTrailingSlash({} as Route<readonly ["s"], NoQuery>)', '"/s/"'],
  ['route(["s"], { q: text })', "`/s?${string}`"],
  ['route(["s"], { t: list(text) })', "`/s?${string}`"],
  ['route(["s"], { q: optional(text) })', '"/s" | `/s?${string}`'],
  ['route(["s"], { q: optional(text), p: text })', "`/s?${string}`"],
  // Text that is escaped, as `/a%20b`, has no exact type.
  ['route(["a b"])', "`/${string}`"],
  ['route(["\u00e9", "x"])', "`/${string}/x`"],
  ['route([param("tab", oneOf("a", "b c"))])', "`/${string}`"],
  // `" 7"` is a `${number}` too, and it is written `%207`.
  [
    'route([param("n", oneOf(...({} as ReadonlyArray<`${number}`>)))])',
    "`/${string}`",
  ],
  ["looseRoute([{} as `${number}`])", "`/${string}`"],
  ['looseRoute([{} as `a${"b" | "c"}`])', '"/ab" | "/ac"'],
  ["looseRoute([{} as `a${string}`])", "`/${string}`"],
  // The type of a URL has no mark that a program put on its own texts.
  ["looseRoute([{} as string & { readonly mark: 1 }])", "`/${string}`"],
  ['looseRoute([{} as "ab" & { readonly mark: 1 }])', "`/${string}`"],
  ["looseRoute([{} as Uppercase<string>])", "`/${string}`"],
  // A value of a program's own conversion can have any text.
  [
    'route([param("n", conversion<number>({ read: () => ({ success: true, '
      + 'data: 7 }), write: () => "seven" }))])',
    "`/${string}`",
  ],
  // `1e+21` is written `1e%2B21`, so the text of `number` stays open.
  ['route([param("n", number)])', "`/${string}`"],
  // Names and descriptions that the compiler does not know.
  ['looseRoute(["a", name])', "`/a/${string}`"],
  ["looseRoute(names)", "`/${string}`"],
  ['looseRoute(["a", ...names])', "`/a${string}`"],
  ['looseRoute([...names, "a"])', "`/${string}`"],
  [
    'looseRoute(["a"], {} as Readonly<Record<string, QueryPart>>)',
    '"/a" | `/a?${string}`',
  ],
  [
    'looseRoute(["a"], {} as Readonly<Record<string, Conversion<string>>>)',
    '"/a" | `/a?${string}`',
  ],
  ['looseRoute(["a"], { q: {} as QueryPart })', '"/a" | `/a?${string}`'],
  [
    'looseRoute(["a"], {} as { readonly q?: Conversion<string> })',
    '"/a" | `/a?${string}`',
  ],
  [
    'looseRoute(["a"], {} as Readonly<Record<`x${string}`, typeof text>>)',
    '"/a" | `/a?${string}`',
  ],
  ["{} as AnyRoute", "`/${string}` | `/${string}?${string}`"],
  // Joining.
  ['withoutQuery(withTrailingSlash(route(["a"], { q: text })))', '"/a/"'],
  ['pipe(route(["a"]), append(route(["b"])))', '"/a/b"'],
  ['append(route(["a"]), route(["b"], { q: text }))', "`/a/b?${string}`"],
  ['append(route(["a"], { q: text }), route(["b"]))', "`/a/b?${string}`"],
  ['append(route(["a"]), withTrailingSlash(route(["b"])))', '"/a/b/"'],
  ['append(route(["a"]), withTrailingSlash(route([])))', '"/a"'],
  // Only the first set of texts is spelled out.
  [
    'route([param("a", oneOf("x", "y")), param("b", oneOf("x", "y"))])',
    "`/x/${string}` | `/y/${string}`",
  ],
];

await test("a route gives the type of its URLs", () => {
  const checkAt = ([route, url]: readonly [string, string], index: number) =>
    `const url${String(index)} = urlOf(${route}); `
    + `const is${String(index)}: Exact<typeof url${String(index)}, ${url}>`
    + " = true;";
  const code = [...prelude, ...types.map(checkAt)].join("\n");
  for (const mode of modes) {
    const lines = compileText(code, file, project, mode).map(({ line }) =>
      types.at(line - prelude.length - 1),
    );
    assert.deepEqual(lines, []);
  }
});

const uses = [
  'const user = route(["users", param("id", integer)]);',
  'const team = route(["teams", param("id", integer)]);',
  'const tab = route(["t", param("tab", oneOf("edit", "view"))]);',
  'const search = route(["s"], { q: text });',
  "declare const openUser: (url: RouteUrl<typeof user>) => void;",
  "openUser(get(safeRenderUrl(user, { path: { id: 7 } })));",
  'openUser("/users/7");',
  "const closed = withTrailingSlash(user);",
  "get(safeRenderUrl(closed, { path: { id: 7 } }));",
  "const read: Exact<RouteValues<typeof closed>,"
    + " RouteValues<typeof user>> = true;",
  "const readId: RouteValues<typeof closed>['path']['id'] = 7;",
  "const asText: string = get(safeRenderUrl(user, { path: { id: 7 } }));",
  // A type of the program that loses the slash at the end. The pattern knows.
  'const lost: Route<readonly ["s"], NoQuery> = withTrailingSlash(',
  '  route(["s"]));',
  'const lostPattern: Exact<PatternOf<typeof lost>, "/s" | "/s/"> = true;',
];

const wrong = [
  "openUser(get(safeRenderUrl(team, { path: { id: 7 } })));",
  'openUser("/user/7");',
  'openUser("/users/seven");',
  'openUser("/users/7/");',
  'openUser("/users/7?page=2");',
  'openUser("https://h.example/users/7");',
  "openUser(name);",
  "openUser(get(safeRender(user, { path: { id: 7 } })));",
  "const c: Conversion<number, `${number}`> = conversion<number>({ read: "
    + '() => ({ success: true, data: 7 }), write: () => "seven" });',
  'const t: RouteUrl<typeof tab> = "/t/veiw";',
  'const s: RouteUrl<typeof search> = "/s";',
  'safeRenderUrl(user, { path: { id: "7" } });',
  'safeRenderUrl(closed, { path: { id: "7" } });',
  // A query that may hold something is no query that was left out.
  'const e1: Route<readonly ["s"], NoQuery> = route(["s"], {} as object);',
  'const e2: Route<readonly ["s"], NoQuery> = route(["s"], { q: text });',
  'const e3: Route<readonly ["s"], object> = route(["s"], { q: text });',
  "const e4: typeof user & Open = withTrailingSlash(user);",
];

await test("a wrong URL is refused on its own line", () => {
  const code = [...prelude, ...uses, ...wrong].join("\n");
  const firstWrong = prelude.length + uses.length + 1;
  const expected = wrong.map((_, index) => firstWrong + index);
  for (const mode of modes) {
    const found = compileText(code, file, project, mode);
    assert.deepEqual([...new Set(found.map(({ line }) => line))], expected);
  }
});

await test("three sets of 50 texts compile", () => {
  const choices = Array.from(
    { length: 50 },
    (_, index) => `"c${String(index)}"`,
  );
  const partAt = (name: string) =>
    `param("${name}", oneOf(${choices.join(", ")}))`;
  const code = [
    ...prelude,
    `const big = route([${["a", "b", "c"].map(partAt).join(", ")}]);`,
    'const url: RouteUrl<typeof big> = "/c0/c1/c49";',
    'const other: RouteUrl<typeof big> = "/c50/c1/c49";',
  ];
  const found = compileText(code.join("\n"), file);
  assert.deepEqual(
    found.map(({ line }) => line),
    [code.length],
  );
});
