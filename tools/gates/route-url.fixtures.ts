/** Where the compiled texts stand, so that their imports resolve. */
export const file = "test/facade/virtual.ts";

/** What a program imports, and three functions for the tests. */
export const prelude: ReadonlyArray<string> = [
  "import { append, boolean, conversion, instant, integer, list, number,",
  "  oneOf, optional, pair, param, route, safeRender, safeRenderUrl, text,",
  "  transform, withoutQuery, withTrailingSlash }",
  '  from "../../src/facade/routes/index.ts";',
  "import type { AnyRoute, Conversion, NoQuery, Open, Part, QueryPart,",
  "  Reading, Route, PatternOf, RouteUrl, RouteValues, SafeResult }",
  '  from "../../src/facade/routes/index.ts";',
  'import { pipe } from "effect";',
  'import type { Exact } from "../../tools/gates/exact.ts";',
  // The descriptions that a program could give with a type of its own.
  "declare const looseRoute: <const P extends ReadonlyArray<Part>,",
  "  const Q extends object = NoQuery>(path: P, query?: Q) =>",
  "  Route<P, Q> & Open;",
  "declare const urlOf: <R extends AnyRoute>(route: R) => RouteUrl<R>;",
  "declare const get: <A>(result: SafeResult<A, unknown>) => A;",
  "declare const name: string;",
  "declare const names: ReadonlyArray<string>;",
  "const userId = pipe(integer, transform({",
  "  read: id => ({ success: true, data: { id } }),",
  "  write: (user: { readonly id: number }) => user.id }));",
];
