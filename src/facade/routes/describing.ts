import { pipe } from "../../domain/flow.ts";
import type { AnyRoute } from "../../domain/route.ts";
import type {
  Appended,
  AppendedAfter,
  Following,
  LooseRoute,
  Open,
} from "../../domain/route-end-types.ts";
import type { CheckPath, CheckQuery } from "../../domain/route-name-types.ts";
import type {
  NoQuery,
  Part,
  QueryPart,
  Route,
} from "../../domain/route-types.ts";
import type {
  InvalidRoute,
  NoCommonPattern,
  NotARoute,
} from "../../format/coded-route-failure.ts";
import {
  joinFailure,
  patternFailure,
  routeFailure,
} from "../../format/public-route-failure.ts";
import type { PatternOf } from "../../format/route-pattern-type.ts";
import type { SafeResult } from "../safe-result.ts";
import { toSafe } from "../safe-result.ts";
import { routeDataOrThrow } from "./route-or-throw.ts";
import type { AppendedRoutes, QueryDescription } from "./typed.ts";
import { describe, isPiped, join, writePattern } from "./typed.ts";

// The functions that take a description apart from any URL. A failure here is
// a mistake in the program, so each has a form that throws and one that
// returns the failure.
//
// Each `append` has one signature for both call styles. With two signatures,
// TypeScript 6 loses the names of the values in a call inside another, such as
// `safeRender(append(first, second), values)`.

/**
 * The query can be omitted only if its type is exactly `NoQuery`. Checking
 * assignment both ways keeps narrower types such as `never` from omitting it.
 */
type QueryArgument<Query> = [Query, NoQuery] extends [NoQuery, Query]
  ? readonly [query?: Query & CheckQuery<Query>]
  : readonly [query: Query & CheckQuery<Query>];

/**
 * Describes a URL once, so that a program can write it from values and read the
 * values back. The path is a list that reads like the URL: a text is a fixed
 * name, and `param` is a name that changes. The query, the part after `?`, is
 * an object from names to conversions, in the order in which they are written.
 * Leave it out if there is none.
 *
 * TypeScript refuses names that are not literals, and most wrong ones. The
 * program refuses the rest when it runs: a fixed name that `url.segment`
 * refuses, such as `..`, a parameter called `constructor` or like anything else
 * that every object has, a query name of digits only, and a name used twice in
 * the path or twice in the query. It then throws a plain `Error` whose `cause`
 * is the failure, with a `code` such as `InvalidFixedName`.
 *
 * @example
 * ```ts
 * const reports = route(["users", param("user_id", integer), "reports"], {
 *   page: optional(integer),
 * });
 * pattern(reports); // "/users/:user_id/reports"
 * // With the values { path: { user_id: 7 }, query: { page: 2 } } its URL is
 * // "/users/7/reports?page=2".
 * ```
 */
export const route = <
  const Path extends ReadonlyArray<Part>,
  const Query extends QueryDescription = NoQuery,
>(
  path: Path & CheckPath<Path>,
  ...[query]: QueryArgument<Query>
): Route<Path, Query> & Open =>
  pipe(describe<Path, Query>(path, query), toRoute, routeDataOrThrow);

/**
 * Describes a URL as `route` does, and returns the failure of a wrong
 * description. Its values have the types that the conversions give them.
 */
export function safeRoute<
  const Path extends ReadonlyArray<Part>,
  const Query extends QueryDescription = NoQuery,
>(
  path: Path & CheckPath<Path>,
  ...args: QueryArgument<Query>
): SafeResult<Route<Path, Query> & Open, InvalidRoute>;
/**
 * Describes a URL whose names are only known when the program runs, such as
 * names from a file. TypeScript cannot know its values, so they have the type
 * `unknown`, and `safeRender` checks them when it writes.
 */
export function safeRoute(
  path: ReadonlyArray<Part>,
  query?: Readonly<Record<string, QueryPart>>,
): SafeResult<LooseRoute, InvalidRoute>;
/** Describes a URL and returns the failure of a wrong description. */
export function safeRoute(
  path: ReadonlyArray<Part>,
  query?: Readonly<Record<string, QueryPart>>,
): SafeResult<AnyRoute, InvalidRoute> {
  return pipe(describe(path, query), toRoute);
}

/**
 * Puts the path of `second` after that of `first`, and keeps the query
 * parameters of both. The result ends as `second` does. With one route it
 * waits for the route before it, for use in a pipe:
 * `pipe(first, append(second))`.
 *
 * Throws a plain `Error` for routes that it cannot join. The `code` of the
 * `cause` is `EndsWithSlash` if `first` has a slash at its end, and
 * `RepeatedName` if both have a path parameter, or both have a query
 * parameter, of the same name. TypeScript refuses both mistakes when it knows
 * the names.
 */
export function append<
  First extends AnyRoute,
  Second extends AnyRoute | undefined = undefined,
>(
  first: First,
  second?: Second & Following<First, Second>,
): Second extends AnyRoute
  ? Appended<First, Second>
  : <Before extends AnyRoute>(before: Before) => AppendedAfter<Before, First>;
/** Joins two routes in either call style. */
export function append(...routes: AppendedRoutes): unknown {
  const [first, second] = routes;
  return isPiped(routes) ? appending(first) : joining(first, second);
}

/**
 * Joins two routes as `append` does, in the same two call styles, and returns
 * the route or the failure.
 */
export function safeAppend<
  First extends AnyRoute,
  Second extends AnyRoute | undefined = undefined,
>(
  first: First,
  second?: Second,
): Second extends AnyRoute
  ? SafeResult<Appended<First, Second>, InvalidRoute | NotARoute>
  : <Before extends AnyRoute>(
      before: Before,
    ) => SafeResult<Appended<Before, First>, InvalidRoute | NotARoute>;
/** Joins two routes in either call style and returns the failure. */
export function safeAppend(...routes: AppendedRoutes): unknown {
  const [first, second] = routes;
  return isPiped(routes) ? safeAppending(first) : safeJoining(first, second);
}

/**
 * Gives the pattern of a route for a router, such as `/users/:user_id`, with
 * the literal type `"/users/:user_id"`. Express, Fastify, Hono, React Router,
 * Effect and `URLPattern` read it the same way. The query is no part of it.
 *
 * The routers differ in how they write a fixed name with a character outside
 * `A-Z a-z 0-9 . _ ~ -`, such as `a b` or `é`. For a route with one, this
 * throws a plain `Error` whose `cause` has the code `NoCommonPattern`. Write
 * that pattern from `parts`, for the router that you use.
 *
 * A router can take more URLs than the route: some ignore upper and lower case
 * or a slash at the end. Read the URL with `parse` before you decide who may
 * see the page.
 */
export const pattern = <R extends AnyRoute>(described: R): PatternOf<R> =>
  pipe(safePattern(described), routeDataOrThrow);

/** Gives the pattern as `pattern` does, or the failure `NoCommonPattern`. */
export const safePattern = <R extends AnyRoute>(
  described: R,
): SafeResult<PatternOf<R>, NoCommonPattern | NotARoute> =>
  pipe(writePattern(described), toPattern);

const toRoute = /* @__PURE__ */ toSafe(routeFailure);
const toJoined = /* @__PURE__ */ toSafe(joinFailure);
const toPattern = /* @__PURE__ */ toSafe(patternFailure);

const safeJoining = (
  first: AnyRoute | undefined,
  second: AnyRoute | undefined,
) => pipe(join(first, second), toJoined);

const safeAppending = (second: AnyRoute | undefined) => (first: AnyRoute) =>
  safeJoining(first, second);

const joining = (first: AnyRoute | undefined, second: AnyRoute | undefined) =>
  pipe(safeJoining(first, second), routeDataOrThrow);

const appending = (second: AnyRoute | undefined) => (first: AnyRoute) =>
  joining(first, second);
