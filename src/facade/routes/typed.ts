import type { AnyConversion } from "../../domain/conversion.ts";
import type { Equivalence } from "../../domain/equivalence.ts";
import { pipe } from "../../domain/flow.ts";
import type { InvalidRoute, NotARoute } from "../../domain/invalid-route.ts";
import type { NotAList } from "../../domain/list.ts";
import { isSingleton } from "../../domain/list.ts";
import type { Result } from "../../domain/result.ts";
import { map } from "../../domain/result.ts";
import type { AnyRoute } from "../../domain/route.ts";
import {
  checkRoute,
  closeRoute,
  describeRoute,
  dropQuery,
  joinRoutes,
} from "../../domain/route.ts";
import type {
  Appended,
  LooseRoute,
  Open,
  WithoutQuery,
  WithTrailingSlash,
} from "../../domain/route-end-types.ts";
import type { CheckPath, CheckQuery } from "../../domain/route-name-types.ts";
import type {
  NoQuery,
  Part,
  QueryPart,
  Route,
  RouteValues,
  ValueOf,
} from "../../domain/route-types.ts";
import type { NotAFunction } from "../../domain/function-kind.ts";
import type { ConversionFault } from "../../format/conversion-faults.ts";
import { findFaults } from "../../format/conversion-faults.ts";
import type {
  UnreadableRoute,
  UnwritableRoute,
} from "../../format/invalid-route-values.ts";
import type { Pair } from "../../format/query-text.ts";
import type { RouteInput } from "../../format/route-input.ts";
import { parseRoute, parseRouteLenient } from "../../format/route-parse.ts";
import type { NoCommonPattern } from "../../format/route-pattern.ts";
import { patternOf } from "../../format/route-pattern.ts";
import type { PatternOf } from "../../format/route-pattern-type.ts";
import { renderRoute } from "../../format/route-render.ts";
import type { RouteUrl } from "../../format/route-url-type.ts";

// The core checks routes, values and texts at runtime. Its results do not
// carry the names or value types of a particular description. The overloads
// here supply those types for each routes entry. TypeScript checks only that
// the signatures are compatible. Type tests check the promised types, and
// round-trip tests exercise the values the core actually returns.

/** The query of a description, by name. */
export type QueryDescription = Readonly<Record<string, QueryPart>> | object;

/** What the lenient reader gives. See `parseLenient` of the entry. */
export type LenientRouteValues<R> = RouteValues<R> & {
  readonly unknown: ReadonlyArray<Pair>;
};

/**
 * The arguments of `append` in both call styles. `append(second)` has one, and
 * waits for the route before it. JavaScript can omit both arguments.
 */
export type AppendedRoutes = readonly [
  route?: AnyRoute | undefined,
  second?: AnyRoute | undefined,
];

/** Whether the single argument leaves `append` waiting for the first route. */
export const isPiped = isSingleton;

/** Checks a description whose names TypeScript knows. */
export function describe<
  const Path extends ReadonlyArray<Part>,
  const Query extends QueryDescription = NoQuery,
>(
  path: Path & CheckPath<Path>,
  query?: Query & CheckQuery<Query>,
): Result<Route<Path, Query> & Open, InvalidRoute>;
/** Checks any description. */
export function describe(
  path: ReadonlyArray<Part>,
  query?: Readonly<Record<string, QueryPart>>,
): Result<LooseRoute, InvalidRoute>;
/** Checks a description. A query that is left out has no parameters. */
export function describe(path: unknown, query: unknown = {}): unknown {
  return describeRoute(path, query);
}

/** Joins two routes and the types of their values. */
export function join<
  First extends AnyRoute | undefined,
  Second extends AnyRoute | undefined,
>(
  first: First,
  second: Second,
): Result<Appended<First, Second>, InvalidRoute | NotARoute>;
/** Joins two routes. */
export function join(
  first: AnyRoute | undefined,
  second: AnyRoute | undefined,
): unknown {
  return joinRoutes(first, second);
}

/** Adds the slash to the route and to its type. */
export function close<R extends AnyRoute>(
  route: R,
): Result<WithTrailingSlash<R>, NotARoute>;
/** Adds a slash at the end. */
export function close(route: AnyRoute): unknown {
  return pipe(checkRoute(route), map(closeRoute));
}

/** Drops the query from the route and from its type. */
export function withoutParameters<R extends AnyRoute>(
  route: R,
): Result<WithoutQuery<R>, NotARoute>;
/** Drops the query. */
export function withoutParameters(route: AnyRoute): unknown {
  return pipe(checkRoute(route), map(dropQuery));
}

/** Reads the exact spelling, with the types of the route's values. */
export function read<R extends AnyRoute>(
  route: R,
  text: string,
): Result<RouteValues<R>, UnreadableRoute>;
/** Reads the exact spelling. */
export function read(route: AnyRoute, text: string): unknown {
  return parseRoute(route, text);
}

/** Reads any accepted spelling, with the types of the route's values. */
export function readLenient<R extends AnyRoute>(
  route: R,
  text: string,
): Result<LenientRouteValues<R>, UnreadableRoute>;
/** Reads any accepted spelling. */
export function readLenient(route: AnyRoute, text: string): unknown {
  return parseRouteLenient(route, text);
}

/** Writes the URL, with the type of the route's URLs. */
export function writeUrl<R extends AnyRoute>(
  route: R,
  values: RouteInput<NoInfer<R>>,
): Result<RouteUrl<R>, UnwritableRoute>;
/** Writes the URL. */
export function writeUrl(route: AnyRoute, values: unknown): unknown {
  return renderRoute(route, values);
}

/** Writes the pattern, with its text as its type. */
export function writePattern<R extends AnyRoute>(
  route: R,
): Result<PatternOf<R>, NoCommonPattern | NotARoute>;
/** Writes the pattern. */
export function writePattern(route: AnyRoute): unknown {
  return patternOf(route);
}

/** Tries a conversion and reports faults with the conversion's value type. */
export function tryConversion<C extends AnyConversion>(
  conversion: C,
  values: ReadonlyArray<ValueOf<C>>,
  equals?: (left: ValueOf<C>, right: ValueOf<C>) => boolean,
): Result<
  ReadonlyArray<ConversionFault<ValueOf<C>>>,
  InvalidRoute | NotAList | NotAFunction
>;
/** Checks the inputs and tries each value using the route writer and reader. */
export function tryConversion(
  conversion: AnyConversion,
  values: unknown,
  equals?: Equivalence,
): unknown {
  return findFaults(conversion, values, equals);
}
