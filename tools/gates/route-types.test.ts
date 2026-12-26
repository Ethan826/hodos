import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import { partsOf } from "../../src/domain/conversion.ts";
import { describeRoute } from "../../src/domain/route.ts";
import { instant } from "../../src/format/conversions.ts";
import { renderRoute } from "../../src/format/route-render.ts";
import { compileText } from "./compiler-fixture.ts";

const file = "test/facade/virtual.ts";
const project = "test/tsconfig.json";

/** An optional value may be `undefined` in one of these modes of TypeScript. */
const modes = [true, false].map(exactOptionalPropertyTypes => ({
  exactOptionalPropertyTypes,
}));

/** Functions with the types that the public ones will have. */
const prelude = [
  'import { list, optional } from "../../src/domain/conversion.ts";',
  "import type { AnyConversion, Conversion } from",
  '  "../../src/domain/conversion.ts";',
  'import type { AnyRoute } from "../../src/domain/route.ts";',
  "import type { CheckPath, CheckQuery } from",
  '  "../../src/domain/route-name-types.ts";',
  "import type { Joined, NoQuery, Param, Part, QueryPart, Route,",
  '  RouteValues } from "../../src/domain/route-types.ts";',
  'import type { RouteInput } from "../../src/format/route-input.ts";',
  'import { conversion } from "../../src/format/conversion.ts";',
  'import type { Exact } from "../../tools/gates/exact.ts";',
  "import { boolean, instant, integer, oneOf, text } from",
  '  "../../src/format/conversions.ts";',
  "declare const param: <const N extends string,",
  '  C extends AnyConversion<"single", "required">>(name: N, as: C) =>',
  "  Param<N, C>;",
  "declare const route: <const P extends ReadonlyArray<Part>,",
  "  const Q extends Readonly<Record<string, QueryPart>> | object = NoQuery>(",
  "  path: P & CheckPath<P>, query?: Q & CheckQuery<Q>) => Route<P, Q>;",
  "declare const append: <A extends AnyRoute, B extends AnyRoute>(",
  "  first: A, second: B) => Joined<A, B>;",
  "declare const render: <R extends AnyRoute>(",
  "  route: R, values: RouteInput<NoInfer<R>>) => string;",
  "declare const parse: <R extends AnyRoute>(",
  "  route: R, text: string) => RouteValues<R>;",
  "declare const point: Conversion<{ readonly x: number }>;",
  "declare const name: string;",
  "declare const absent: () => { success: true; data: undefined };",
  'const page = route(["u", param("id", integer)],',
  "  { page: optional(integer) });",
  'const none = route(["u"]);',
  "const both = append(none, page);",
];

const right = [
  'const full = route(["u", param("id", integer), "x-y",',
  '  param("tab", oneOf("edit", "view"))], { "sort-by": text,',
  '  page: optional(integer), "tag[]": optional(list(text)),',
  "  at: optional(instant), on: list(boolean) });",
  "const values = parse(full, name);",
  "const path: Exact<typeof values.path,",
  '  { readonly id: number; readonly tab: "edit" | "view" }> = true;',
  "const query: Exact<typeof values.query, {",
  '  readonly "sort-by": string; readonly on: ReadonlyArray<boolean>;',
  "  readonly page?: number; readonly at?: Date;",
  '  readonly "tag[]"?: ReadonlyArray<string> }> = true;',
  "declare const maybe: number | undefined;",
  'render(full, { path: { id: 1, tab: "edit" },',
  '  query: { "sort-by": "a", page: maybe, on: [true] } });',
  "render(none, {});",
  'render(route(["s"], { q: optional(text) }), {});',
  'const deep = append(append(route(["a", param("p", point)]),',
  '  route(["b"], { q: text })), page);',
  'render(deep, { path: { p: { x: 1 }, id: 7 }, query: { q: "a" } });',
  "const x: number = parse(deep, name).path.p.x;",
  "const id: number = parse(deep, name).path.id;",
  "const generic = <R extends AnyRoute>(one: R) => parse(one, name);",
  "const same: number = generic(page).path.id;",
];

await test("a route's description gives the types of its values", () => {
  const lines = [...prelude, ...right];
  for (const mode of modes) {
    const found = compileText(lines.join("\n"), file, project, mode);
    assert.deepEqual(found, [], JSON.stringify(mode));
  }
});

await test("a path of 200 names and a query of 60 compile", () => {
  const pieceAt = (_: unknown, index: number) =>
    `"f${String(index)}", param("p${String(index)}", text)`;
  const pieces = Array.from({ length: 100 }, pieceAt);
  const entryAt = (_: unknown, index: number) =>
    `q${String(index)}: optional(text)`;
  const entries = Array.from({ length: 60 }, entryAt);
  const long = [
    `const long = route([${pieces.join(", ")}], { ${entries.join(", ")} });`,
    "const { path, query } = parse(long, name);",
    "const last: Exact<typeof path.p99, string> = true;",
    "const lastQuery: Exact<typeof query.q59, string | undefined> = true;",
  ];
  assert.deepEqual(compileText([...prelude, ...long].join("\n"), file), []);
});

const wrong = [
  'route([""]);',
  'route([".."]);',
  'route(["a/b"]);',
  "route([name]);",
  'route([param("a-b", text)]);',
  'route([param("1a", text)]);',
  'route([param("constructor", text)]);',
  'route([param("\u212a", text)]);',
  'route([param("a", text), "x", param("a", integer)]);',
  'route([], { "12": text });',
  "route([], { constructor: text });",
  "route([], { __defineGetter__: text });",
  'route([], { "": text });',
  'route([], { a: "text" });',
  'param("a", optional(text));',
  'param("a", list(text));',
  'conversion({ read: absent, write: () => "" });',
  "list(list(text));",
  "list(optional(text));",
  "optional(optional(text));",
  "render(page, {});",
  'render(page, { path: { id: "7" } });',
  "render(page, { path: { id: 7 }, query: { pgae: 1 } });",
  "render(none, { query: { page: 1 } });",
  "render(both, { path: {} });",
  'render(both, { path: { id: 7 }, query: { page: "1" } });',
  "parse(page, name).path.other;",
  "parse(page, name).query.page.toFixed();",
];

await test("each wrong use of a route is refused on its own line", () => {
  const lines = [...prelude, ...wrong];
  const firstWrong = prelude.length + 1;
  const expected = wrong.map((_, index) => firstWrong + index);
  for (const mode of modes) {
    const found = compileText(lines.join("\n"), file, project, mode);
    assert.deepEqual([...new Set(found.map(({ line }) => line))], expected);
  }
});

await test("a date from another realm is a date", () => {
  const { codec } = partsOf(instant);
  const date: unknown = runInNewContext("new Date(0)");
  assert.deepEqual(codec.write(date), {
    _tag: "Success",
    success: "1970-01-01T00:00:00.000Z",
  });
});

await test("an object of values from another realm is refused", () => {
  const foreign: unknown = runInNewContext("({})");
  const route = describeRoute([], {});
  assert.ok("success" in route);
  assert.deepEqual(renderRoute(route.success, foreign), {
    _tag: "Failure",
    failure: { _tag: "InvalidValues", part: "values" },
  });
  assert.deepEqual(describeRoute([], foreign), {
    _tag: "Failure",
    failure: { _tag: "InvalidDescription", part: "query" },
  });
});
