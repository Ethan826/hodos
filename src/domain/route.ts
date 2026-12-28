import { pipe } from "./flow.ts";
import { hasOnlyItems } from "./holes.ts";
import type { InvalidRoute, NotARoute } from "./invalid-route.ts";
import { isList, isNonEmpty, itemsOf } from "./list.ts";
import { isPlainObject, ownNames } from "./plain-object.ts";
import type { Result } from "./result.ts";
import { all, fail, flatMap, succeed } from "./result.ts";
import { refuseRepeats } from "./route-names.ts";
import type {
  PathParameter,
  PathPiece,
  QueryParameter,
} from "./route-pieces.ts";
import {
  admitParameter,
  admitPiece,
  invalidDescription,
  nameOf,
} from "./route-pieces.ts";
import { textOf } from "./segment.ts";
import { shownBy } from "./shown.ts";

/** What a route is made of. */
interface RouteParts {
  readonly path: ReadonlyArray<PathPiece>;
  readonly query: ReadonlyArray<QueryParameter>;
  readonly hasTrailingSlash: boolean;
}

/** The symbol that keeps route data out of JSON and string keys. */
const contents: unique symbol = Symbol("hodos/Route");

/** A checked route whose names and value types are not known here. */
export interface AnyRoute {
  readonly [contents]: RouteParts;
}

/** A private field proves origin even when a caller copies symbol keys. */
class RouteHandle implements AnyRoute {
  readonly #checked = true;
  readonly [contents]: RouteParts;

  constructor(parts: RouteParts) {
    this[contents] = Object.freeze(parts);
    Object.setPrototypeOf(this, shownRoute);
    Object.freeze(this);
  }

  /** Tests the private field without calling a proxy's property traps. */
  static readonly has = (value: object): value is AnyRoute => #checked in value;
}

/** The data behind a route. */
export const routeParts = (route: AnyRoute): RouteParts => route[contents];

/** Whether an unknown value was made as a route by this module. */
const isAnyRoute = (input: unknown): input is AnyRoute =>
  typeof input === "object" && input !== null && RouteHandle.has(input);

/**
 * Keeps an input that is a route. The functions here that can fail call it
 * themselves. `closeRoute` and `dropQuery` cannot, so their public forms
 * have to check first.
 */
export const checkRoute = <R>(input: R): Result<R & AnyRoute, NotARoute> =>
  isAnyRoute(input) ? succeed(input) : fail({ _tag: "NotARoute" });

/** Whether a piece of a path is a parameter. */
export const isParameter = (piece: PathPiece): piece is PathParameter =>
  "codec" in piece;

/**
 * Checks fixed names and parameters in a path list, then conversions in a
 * plain query object. The route keeps frozen copies in description order.
 * Names must be distinct within the path and within the query.
 */
export const describeRoute = (
  path: unknown,
  query: unknown,
): Result<AnyRoute, InvalidRoute> => {
  if (!isList(path) || !hasOnlyItems(path)) return invalidDescription("path");
  if (!isPlainObject(query)) return invalidDescription("query");
  const withQuery = (pieces: ReadonlyArray<PathPiece>) => {
    const finish = (parameters: ReadonlyArray<QueryParameter>) =>
      distinctRoute(pieces, parameters, false);
    return pipe(
      all(ownNames(query).map(admitParameter(query))),
      flatMap(finish),
    );
  };
  return pipe(all(itemsOf(path).map(admitPiece)), flatMap(withQuery));
};

/**
 * Appends the second path and query to the first in order. The second route
 * determines the trailing slash. Joining refuses a slash at the end of the
 * first route, which would become a separator in the middle, and shared
 * parameter names within either part.
 */
export const joinRoutes = (
  first: AnyRoute,
  second: AnyRoute,
): Result<AnyRoute, InvalidRoute | NotARoute> => {
  const checkSecond = () => checkRoute(second);
  const join = () => joinChecked(first, second);
  return pipe(checkRoute(first), flatMap(checkSecond), flatMap(join));
};

/** The same route with a slash at its end. `/` has one already. */
export const closeRoute = (route: AnyRoute): AnyRoute => {
  const parts = routeParts(route);
  const hasTrailingSlash = isNonEmpty(parts.path);
  return seal({ ...parts, hasTrailingSlash });
};

/** The same route without its query parameters. */
export const dropQuery = (route: AnyRoute): AnyRoute =>
  seal({ ...routeParts(route), query: [] });

/** A route with a trailing slash can only be second in a join. */
const joinChecked = (
  first: AnyRoute,
  second: AnyRoute,
): Result<AnyRoute, InvalidRoute> => {
  const before = routeParts(first);
  const after = routeParts(second);
  if (before.hasTrailingSlash) return fail({ _tag: "EndsWithSlash" });
  return distinctRoute(
    before.path.concat(after.path),
    before.query.concat(after.query),
    after.hasTrailingSlash,
  );
};

const seal = ({ path, query, hasTrailingSlash }: RouteParts): AnyRoute =>
  new RouteHandle({
    path: Object.freeze([...path]),
    query: Object.freeze([...query]),
    hasTrailingSlash,
  });

/** A name can appear once in each part, since their values are separate. */
const distinctRoute = (
  path: ReadonlyArray<PathPiece>,
  query: ReadonlyArray<QueryParameter>,
  hasTrailingSlash: boolean,
): Result<AnyRoute, InvalidRoute> => {
  const route = seal({ path, query, hasTrailingSlash });
  const checkQuery = () => pipe(query.map(nameOf), refuseRepeats(route));
  return pipe(
    path.filter(isParameter).map(nameOf),
    refuseRepeats(route),
    flatMap(checkQuery),
  );
};

/** What `console.log` prints for a route. */
const describeForLog = (value: unknown): unknown =>
  isAnyRoute(value) ? shownParts(routeParts(value)) : value;

/**
 * The parts of a route that inspection prints. A parameter is shown as an
 * object, because a fixed name can be `":id"` as well.
 */
const shownParts = ({ path, query, hasTrailingSlash }: RouteParts) => {
  const shownPiece = (piece: PathPiece) =>
    isParameter(piece) ? { parameter: piece.name } : textOf(piece.fixed);
  return {
    path: path.map(shownPiece),
    query: query.map(nameOf),
    hasTrailingSlash,
  };
};

/** The prototype of every route. */
const shownRoute = /* @__PURE__ */ shownBy(describeForLog);
