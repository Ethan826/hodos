import assert from "node:assert/strict";
import { test } from "node:test";
import type {
  AnyConversion,
  AnyRoute,
  Conversion,
} from "../../src/facade/routes/index.ts";
import {
  boolean,
  conversion,
  instant,
  integer,
  list,
  number,
  oneOf,
  optional,
  pair,
  route as describe,
  safeRender,
  safeRenderUrl,
  text,
  transform,
  withTrailingSlash,
  withoutQuery,
} from "../../src/facade/routes/index.ts";
import { pipe } from "../../src/domain/flow.ts";
import { routeOf } from "../../test/format/route-fixtures.ts";
import { untyped } from "../../test/format/returns.ts";
import { compileText } from "./compiler-fixture.ts";
import { file, prelude } from "./route-url.fixtures.ts";

// Each route is made twice: here, to write URLs, and as TypeScript, for the
// type of those URLs. The compiler then decides whether each URL fits.

/** A conversion, its TypeScript, and values that it writes in a path. */
interface Kind {
  readonly source: string;
  readonly as: AnyConversion<"single", "required">;
  readonly values: ReadonlyArray<unknown>;
}

/** A conversion of a program: the text of a number is no number. */
const hashed = conversion<number>({
  read: read => ({ success: true, data: Number(read.slice(1)) }),
  write: value => "#" + String(value),
});
const hashedSource =
  "conversion<number>({ read: read => ({ success: true, data: "
  + 'Number(read.slice(1)) }), write: value => "#" + String(value) })';

/** The conversion of the fixture that wraps `integer`. */
const userId: Conversion<{ readonly id: number }> = pipe(
  integer,
  transform({
    read: (id: number) => ({ success: true, data: { id } }),
    write: (user: { readonly id: number }) => user.id,
  }),
);

const numbers = [0, -0, 1.5, -2.5e-7, 1e21, -1e300, Number.MAX_VALUE, 5e-324];
const integers = [0, -0, 7, -3, Number.MAX_SAFE_INTEGER];
const texts = ["a", "a b", "7", "%", "\u00e9", "\u{1f600}", "a?b#c&d", "+"];

const kinds: ReadonlyArray<Kind> = [
  { source: "text", as: text, values: texts },
  { source: "integer", as: integer, values: integers },
  { source: "number", as: number, values: numbers },
  { source: "boolean", as: boolean, values: [true, false] },
  { source: "instant", as: instant, values: [new Date(0), new Date(-1e15)] },
  { source: 'oneOf("a", "b.c")', as: oneOf("a", "b.c"), values: ["a", "b.c"] },
  { source: 'oneOf("a", "b c")', as: oneOf("a", "b c"), values: ["a", "b c"] },
  { source: 'oneOf("+", "1e+21")', as: oneOf("+", "1e+21"), values: ["1e+21"] },
  { source: hashedSource, as: hashed, values: [7, -1] },
  {
    source: "oneOf(0, -7, 1.5, 1e-7)",
    as: oneOf(0, -7, 1.5, 1e-7),
    values: [0, -0, -7, 1.5, 1e-7],
  },
  { source: "oneOf(1, 1e21)", as: oneOf(1, 1e21), values: [1, 1e21] },
  { source: "oneOf(true)", as: oneOf(true), values: [true] },
  {
    source: "pair(integer, text)",
    as: pair(integer, text),
    values: [
      [7, "a"],
      [0, 'b,"c'],
    ],
  },
  { source: "userId", as: userId, values: integers.map(id => ({ id })) },
];

/** One name of a path, and what it adds to the values of the route. */
interface Piece {
  readonly source: (name: string) => string;
  readonly part: (name: string) => unknown;
  readonly values: ReadonlyArray<unknown>;
}

const fixedNames = ["users", "a.b-c_d~0", "a b", "\u00e9", "a:b", "100%", "7"];

const pieces: ReadonlyArray<Piece> = [
  ...fixedNames.map(name => ({
    source: () => JSON.stringify(name),
    part: () => name,
    values: [],
  })),
  ...kinds.map(({ source, as, values }) => ({
    source: (name: string) => `param("${name}", ${source})`,
    part: (name: string) => ({ name, as }),
    values,
  })),
];

/** A query, the TypeScript of a route that has it, and values for it. */
interface Query {
  readonly source: (path: string) => string;
  readonly makeRoute: (path: ReadonlyArray<unknown>) => AnyRoute;
  readonly values: ReadonlyArray<object>;
}

/** The TypeScript of a route with a query. */
const withQuery = (query: string) => (path: string) =>
  `route(${path}, ${query})`;

const routeWith =
  (query: Readonly<Record<string, unknown>>) =>
  (path: ReadonlyArray<unknown>) =>
    routeOf(path, query);

const queryOf = ({ source, as, values }: Kind): ReadonlyArray<Query> => {
  const single = values.map(q => ({ q }));
  return [
    {
      source: withQuery(`{ q: ${source} }`),
      makeRoute: routeWith({ q: as }),
      values: single,
    },
    {
      source: withQuery(`{ q: optional(${source}) }`),
      makeRoute: routeWith({ q: untyped(optional, as) }),
      values: [...single, {}, { q: undefined }],
    },
    {
      source: withQuery(`{ "a b": list(${source}) }`),
      makeRoute: routeWith({ "a b": untyped(list, as) }),
      values: [{ "a b": values }, { "a b": [] }],
    },
    {
      source: withQuery(`{ q: optional(list(${source})), z: optional(text) }`),
      makeRoute: routeWith({
        q: untyped(optional, untyped(list, as)),
        z: optional(text),
      }),
      values: [{ q: values }, { q: [] }, { z: "" }, {}],
    },
  ];
};

/** A query that was left out, or dropped, has the exact type of no query. */
const noQuery: Query = {
  source: path => `route(${path})`,
  makeRoute: path => routeOf(path),
  values: [{}],
};
const droppedQuery: Query = {
  ...noQuery,
  source: path => `withoutQuery(route(${path}, { q: text }))`,
  makeRoute: path => withoutQuery(routeOf(path, { q: text })),
};
/** The type `{}` can hide names, so a URL can have a query for it. */
const emptyQuery: Query = {
  ...noQuery,
  source: withQuery("{}"),
  makeRoute: routeWith({}),
};
const queries: ReadonlyArray<Query> = [
  noQuery,
  droppedQuery,
  emptyQuery,
  ...kinds.flatMap(queryOf),
];

/** Every path of at most two names. */
const paths: ReadonlyArray<ReadonlyArray<Piece>> = [
  [],
  ...pieces.map(piece => [piece]),
  ...pieces.flatMap(first => pieces.map(second => [first, second])),
];

const parameters = ["p0", "p1"];
const nameAt = (index: number): string => parameters[index] ?? "none";

/** The values of a path. Each parameter goes through its own values. */
const pathValues = (path: ReadonlyArray<Piece>): ReadonlyArray<object> => {
  const count = Math.max(1, ...path.map(({ values }) => values.length));
  const valuesAt = (_: unknown, turn: number) =>
    Object.fromEntries(
      path.flatMap(({ values }, index) =>
        values.length === 0
          ? []
          : [[nameAt(index), values[turn % values.length]]],
      ),
    );
  return Array.from({ length: count }, valuesAt);
};

/** The URL of a result that must be a success. */
const written = (result: unknown): string => {
  const data: unknown = Reflect.get(Object(result), "data");
  assert.ok(typeof data === "string", JSON.stringify(result));
  return data;
};

const checksOf = (
  path: ReadonlyArray<Piece>,
  { source, makeRoute, values }: Query,
  isClosed: boolean,
): readonly [source: string, urls: ReadonlyArray<string>] => {
  const parts = path.map(({ part }, index) => part(nameAt(index)));
  const openRoute = makeRoute(parts);
  const route = isClosed ? withTrailingSlash(openRoute) : openRoute;
  const sources = path.map(piece => piece.source);
  const names = sources.map((sourceOf, index) => sourceOf(nameAt(index)));
  const open = source(`[${names.join(", ")}]`);
  const urls = pathValues(path).flatMap(found =>
    values.map(given =>
      written(untyped(safeRender, route, { path: found, query: given })),
    ),
  );
  return [isClosed ? `withTrailingSlash(${open})` : open, urls];
};

/** Each query with short paths, and each path with a few queries. */
const queriesFor = (path: ReadonlyArray<Piece>, index: number) =>
  path.length < 2
    ? queries
    : [noQuery, queries[index % queries.length] ?? noQuery];

const checks = paths.flatMap((path, index) =>
  queriesFor(path, index).flatMap(query => [
    checksOf(path, query, false),
    checksOf(path, query, true),
  ]),
);

await test("every URL that is written fits the type of its route", () => {
  const lineOf = (
    [source, urls]: readonly [string, ReadonlyArray<string>],
    index: number,
  ) => {
    const route = `r${String(index)}`;
    const literals = [...new Set(urls)].map(url => JSON.stringify(url));
    return (
      `const ${route} = ${source}; const u${String(index)}: `
      + `ReadonlyArray<RouteUrl<typeof ${route}>> = [${literals.join(", ")}];`
    );
  };
  const code = [...prelude, ...checks.map(lineOf)].join("\n");
  const refused = compileText(code, file).map(({ line }) =>
    checks.at(line - prelude.length - 1),
  );
  // A few are enough. The process ends without a message on thousands.
  assert.deepEqual(refused.slice(0, 3), []);
  assert.equal(checks.length, 4360);
  assert.equal(checks.flatMap(([, urls]) => urls).length, 37_762);
});

await test("the typed writer gives what the other one gives", () => {
  const users = describe(["users"], { q: optional(text) });
  for (const values of [{}, { query: { q: "a b" } }, { path: { x: 1 } }, 7])
    assert.deepEqual(
      untyped(safeRenderUrl, users, values),
      untyped(safeRender, users, values),
    );
  assert.deepEqual(safeRenderUrl(users, {}), { success: true, data: "/users" });
});
