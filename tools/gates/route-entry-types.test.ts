import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import { compileText, projectConfig } from "./compiler-fixture.ts";
import { repository } from "./lint-fixtures.ts";

const file = "test/facade/virtual.ts";
const project = "test/tsconfig.json";
const entry = "../../src/facade/routes/index.ts";

/** An optional value may be `undefined` in one of these modes of TypeScript. */
const modes = [true, false].map(exactOptionalPropertyTypes => ({
  exactOptionalPropertyTypes,
}));

const prelude = [
  "import { append, boolean, conversion, conversionFaults, describeFailure,",
  "  instant, integer, list, oneOf, optional, param, parse, parseLenient,",
  "  number, pair, parts, pattern, route, safeAppend, safeParse, safeRender,",
  "  safeRoute, text, transform, withoutQuery, withTrailingSlash }",
  `  from "${entry}";`,
  `import type * as Routes from "${entry}";`,
  'import { pipe } from "effect";',
  'import type { Exact } from "../../tools/gates/exact.ts";',
  "declare const name: string;",
  "declare const maybe: number | undefined;",
  "declare const absent: () => { success: true; data: undefined };",
  "declare const point: Routes.Conversion<{ readonly x: number }>;",
  'const page = route(["u", param("id", integer)],',
  "  { page: optional(integer) });",
  'const none = route(["n"]);',
  "const both = append(none, page);",
  "const closed = withTrailingSlash(page);",
  'type UserId = number & { readonly brand: "UserId" };',
  "declare const UserId: (id: number) => UserId;",
  "declare const loose1: Routes.LooseRoute;",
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
  'safeRender(full, { path: { id: 1, tab: "edit" },',
  '  query: { "sort-by": "a", page: maybe, on: [true] } });',
  "safeRender(none, {});",
  "const lenient = parseLenient(page, name);",
  "const rest: Exact<typeof lenient.unknown,",
  "  ReadonlyArray<readonly [name: string, text: string]>> = true;",
  "const again = safeRender(page, { path: lenient.path,",
  "  query: lenient.query });",
  "const read = safeParse(page, name);",
  "const id: Exact<Routes.SafeResult<Routes.RouteValues<typeof page>,",
  "  Routes.UnreadableRoute>, typeof read> = true;",
  // One route inside a call of another function, in both call styles.
  'const three = append(append(route(["a", param("p", point)]),',
  '  route(["b"], { q: text })), page);',
  "const values3 = { path: { p: { x: 1 }, id: 7 },",
  '  query: { q: "a" } };',
  "safeRender(three, values3);",
  'safeRender(append(append(route(["a", param("p", point)]),',
  '  route(["b"], { q: text })), page), values3);',
  "safeRender(pipe(none, append(page)), { path: { id: 7 } });",
  "const piped = pipe(none, append(page), append(none));",
  "const joined = pipe(none, safeAppend(page));",
  "if (joined.success) safeRender(joined.data, { path: { id: 7 } });",
  // The text of a pattern is its type.
  'const pattern1: Exact<ReturnType<typeof asText>, "/u/:id"> = true;',
  "const asText = () => pattern(page);",
  'const pattern2: "/n/u/:id/n" = pattern(piped);',
  'const pattern3: "/u/:id/" = pattern(withoutQuery(closed));',
  'const pattern4: "/n/u/:id/" = pattern(append(none, closed));',
  'const pattern5: "/" = pattern(withTrailingSlash(route([])));',
  'const pattern6: "/" = pattern(route([]));',
  'const pattern7: "/u/:id" = pattern(append(withTrailingSlash(',
  "  route([])), page));",
  "const bare = parse(withoutQuery(page), name).query;",
  "const noQuery: Exact<keyof typeof bare, never> = true;",
  // Names that are known only when the program runs.
  "declare const names: ReadonlyArray<string>;",
  "const loose = safeRoute(names, { q: text });",
  "if (loose.success) {",
  "  safeRender(loose.data, { query: { q: 7 } });",
  "  safeRender(loose.data, { path: { a: 1 } });",
  "  safeRender(loose.data, {});",
  "  const found = parse(loose.data, name);",
  "  const unknownValue: Exact<(typeof found.path)[string], unknown> = true;",
  "  const text1: Exact<ReturnType<typeof looseText>, string> = true;",
  "  const looseText = () => pattern(loose.data);",
  "  safeRender(loose.data, { path: {}, query: { q: 7 } });",
  "}",
  "const onlyNames = safeRoute(names);",
  "if (onlyNames.success) safeRender(onlyNames.data, {});",
  'const strict = safeRoute(["u", param("id", integer)]);',
  "if (strict.success) parse(strict.data, name).path.id.toFixed();",
  "const generic = <R extends Routes.AnyRoute>(one: R) => parse(one, name);",
  "const same: number = generic(page).path.id;",
  "const faults = conversionFaults(list(integer), [[1]],",
  "  (left, right) => left.length === right.length);",
  "for (const fault of faults) fault.value.map(item => item.toFixed());",
  "if (!read.success) describeFailure(read.error);",
  'if (!read.success && read.error.code === "NoMatch")',
  '  if (read.error.problem !== "trailingSlash")',
  "    parts(page).path[read.error.position]?.name.length;",
  'parts(page).path.map(part => part.kind === "fixed");',
  // Two values in one parameter.
  'const span = route(["r", param("in", pair(integer, text))],',
  '  { near: optional(list(pair(point, oneOf("a", "b")))) });',
  "const inside: Exact<ReturnType<typeof parse<typeof span>>, {",
  "  readonly path: { readonly in: readonly [number, string] };",
  "  readonly query: { readonly near?: ReadonlyArray<",
  '    readonly [{ readonly x: number }, "a" | "b"]> } }> = true;',
  'safeRender(span, { path: { in: [1, "b"] },',
  '  query: { near: [[{ x: 1 }, "a"]] } });',
  // Listed numbers and booleans.
  'const sizes = route([param("size", oneOf(10, 25))],',
  "  { on: oneOf(true), any: oneOf(true, false) });",
  "const listed: Exact<ReturnType<typeof parse<typeof sizes>>, {",
  "  readonly path: { readonly size: 10 | 25 };",
  "  readonly query: { readonly on: true; readonly any: boolean } }> = true;",
  // A conversion made from another, with the type of `id` found by TypeScript.
  "const userId = pipe(integer, transform({",
  "  read: id => id > 0",
  "    ? { success: true, data: UserId(id) }",
  '    : { success: false, error: "a positive whole number" },',
  "  write: id => id,",
  "}));",
  "const wrapped: Exact<typeof userId,",
  "  Routes.Conversion<UserId, `${number}`>> = true;",
  "const widened: Routes.Conversion<UserId> = userId;",
  'const own = route(["u", param("id", userId)],',
  "  { all: optional(list(userId)), two: pair(userId, text) });",
  'const ownId: Exact<ReturnType<typeof parse<typeof own>>["path"],',
  "  { readonly id: UserId }> = true;",
  "safeRender(own, { path: { id: UserId(7) },",
  '  query: { two: [UserId(7), "a"] } });',
  "const direct = transform({ write: String, read: (data: string) =>",
  "  ({ success: true, data: Number(data) }) })(text);",
  "const directly: Exact<typeof direct, Routes.Conversion<number>> = true;",
  "conversionFaults(userId, [UserId(7)]);",
  "const row = pipe(pair(integer, text), transform({",
  "  read: ([id, title]) => ({ success: true, data: { id, title } }),",
  "  write: ({ id, title }): readonly [number, string] => [id, title],",
  "}));",
  "const rows: Exact<typeof row, Routes.Conversion<",
  "  { id: number; title: string }>> = true;",
  // A name may be in the path of one route and in the query of the other.
  'append(route([param("a", text)]), route([], { a: text }));',
  "append(loose1, page);",
  "append(page, loose1);",
  "append(loose1, loose1);",
  "const refused = safeAppend(page, page);",
  "const never1: Exact<typeof refused, Routes.SafeResult<never,",
  "  Routes.InvalidRoute | Routes.NotARoute>> = true;",
];

await test("the entry gives the types of its values", () => {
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
  const textAt = (_: unknown, index: number) =>
    `/f${String(index)}/:p${String(index)}`;
  const whole = Array.from({ length: 100 }, textAt).join("");
  const long = [
    `const long = route([${pieces.join(", ")}], { ${entries.join(", ")} });`,
    "const { path, query } = parse(long, name);",
    "const last: Exact<typeof path.p99, string> = true;",
    "const lastQuery: Exact<typeof query.q59, string | undefined> = true;",
    `const whole: "${whole}" = pattern(long);`,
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
  "route(7);",
  "route([7]);",
  "safeRoute(7);",
  "safeRoute(names, { q: 7 });",
  'param("a", optional(text));',
  'param("a", list(text));',
  'conversion({ read: absent, write: () => "" });',
  "list(list(text));",
  "list(optional(text));",
  "optional(optional(text));",
  "safeRender(page, {});",
  "safeRender(page);",
  'safeRender(page, { path: { id: "7" } });',
  "safeRender(page, { path: { id: 7 }, query: { pgae: 1 } });",
  "safeRender(none, { query: { page: 1 } });",
  "safeRender(both, { path: {} });",
  'safeRender(both, { path: { id: 7 }, query: { page: "1" } });',
  "safeRender(withoutQuery(page), { path: { id: 7 }, query: { page: 1 } });",
  "parse(page, name).path.other;",
  "parse(page, name).query.page.toFixed();",
  "parse(page, name).unknown;",
  "parse(page, 7);",
  'parse(["u"], name);',
  "safeParse(page, name).data;",
  "append(closed, none);",
  "append(page, page);",
  'append(page, route([param("id", text)]));',
  'append(page, route(["x"], { page: list(integer) }));',
  "pattern(pipe(page, append(page)));",
  "parse(append(page)(page), name);",
  "pair(list(text), text);",
  "pair(text, optional(text));",
  "pair(text);",
  "conversion({ read: name => ({ success: true, data: name }) });",
  'oneOf("1", 1);',
  "oneOf(1, true);",
  "oneOf(null);",
  "transform({ read: absent, write: () => 1 })(integer);",
  "pipe(text, transform({ read: (id: number) =>"
    + " ({ success: true, data: id }), write: (id: number) => id }));",
  "pipe(list(integer), transform({ read: (data: number) =>"
    + " ({ success: true, data }), write: (id: number) => id }));",
  "pipe(integer, transform({ read: data =>"
    + " ({ success: true, data }), write: () => name }));",
  "safeRender(own1, { path: { id: 7 } });",
  "safeRender(sizes1, { path: { size: 11 } });",
  "append(none, name);",
  "pattern(pipe(closed, append(none)));",
  "append(page)(name);",
  'const wrong1: "/u/:user" = pattern(page);',
  'const wrong2: "/u/:id" = pattern(closed);',
  "pattern(name);",
  'conversionFaults(integer, ["1"]);',
  "conversionFaults(name, []);",
  "conversionFaults(integer, [1], (left: string) => left === name);",
  'describeFailure({ code: "Other" });',
  'describeFailure({ code: "NoMatch" });',
  'describeFailure({ code: "NoMatch", problem: "tooLong" });',
  'describeFailure({ code: "NoMatch", problem: "trailingSlash",'
    + " position: 1 });",
  "loose2.path.id.toFixed();",
];

await test("each wrong use of the entry is refused on its own line", () => {
  const start = [
    ...prelude,
    "declare const names: ReadonlyArray<string>;",
    "declare const loose2: Routes.RouteValues<Routes.LooseRoute>;",
    "declare const userId: Routes.Conversion<UserId>;",
    'const own1 = route([param("id", userId)]);',
    'const sizes1 = route([param("size", oneOf(10, 25))]);',
  ];
  const lines = [...start, ...wrong];
  const expected = wrong.map((_, index) => start.length + 1 + index);
  for (const mode of modes) {
    const found = compileText(lines.join("\n"), file, project, mode);
    assert.deepEqual([...new Set(found.map(({ line }) => line))], expected);
  }
});

await test("the types and the program know the same inherited names", () => {
  const names = Object.getOwnPropertyNames(Object.prototype);
  const union = names.map(name => JSON.stringify(name)).join(" | ");
  const code = [
    "import type { InheritedName } from",
    '  "../../src/domain/route-name-types.ts";',
    'import type { Exact } from "../../tools/gates/exact.ts";',
    `export const same: Exact<InheritedName, ${union}> = true;`,
  ];
  assert.deepEqual(compileText(code.join("\n"), file), []);
});

const exported = {
  values:
    "append boolean conversion conversionFaults describeFailure instant "
    + "integer list number oneOf optional pair param parse parseLenient "
    + "parts pattern route safeAppend safeParse safeParseLenient "
    + "safePattern safeRender safeRenderUrl safeRoute text transform "
    + "withTrailingSlash withoutQuery",
  types:
    "AnyConversion AnyRoute Conversion ConversionFault Functions "
    + "InvalidRoute LenientRouteValues List LooseRoute NoCommonPattern "
    + "NotAFunction NotARoute Optional Param Part PatternOf Presence "
    + "QueryPart Reading Route RouteFailure RouteInput RoutePart "
    + "RouteParts RouteUrl RouteValues SafeResult Sealed Shape "
    + "UnreadableParameter UnreadableRoute UnwritableParameter "
    + "UnwritableRoute",
  // A program names these only in its declarations.
  declared:
    "AppendedAfter CheckPath CheckQuery Closed Flat InvalidPath "
    + "InvalidSegment Joined ListRefusal NoQuery Open PathValues "
    + "QueryDescription RequiredValues ValueOf WithDescription "
    + "WithTrailingSlash WithoutQuery",
};

await test("the entry exports exactly the approved names", () => {
  const filename = join(repository, "src/facade/routes/index.ts");
  const { options } = projectConfig("tsconfig.json");
  const program = ts.createProgram([filename], options);
  const source = program.getSourceFile(filename);
  assert.ok(source !== undefined);
  const checker = program.getTypeChecker();
  const module = checker.getSymbolAtLocation(source);
  assert.ok(module !== undefined);
  const names = checker
    .getExportsOfModule(module)
    .map(symbol => symbol.getName());
  const expected = Object.values(exported).join(" ").split(" ");
  assert.deepEqual(names.sort(), expected.sort());
});
