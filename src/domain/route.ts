import type { Codec, ConversionParts } from "./conversion.ts";
import type { Presence, Shape } from "./conversion.ts";
import { isConversion, isPlain, partsOf } from "./conversion.ts";
import { pipe } from "./flow.ts";
import type { InvalidRoute } from "./invalid-route.ts";
import type { InvalidSegment } from "./invalid-segment.ts";
import { isList, isNonEmpty, itemsOf } from "./list.ts";
import { isPlainObject, ownNames } from "./plain-object.ts";
import type { PlainObject } from "./plain-object.ts";
import type { Result } from "./result.ts";
import { all, fail, flatMap, map, mapError, succeed } from "./result.ts";
import {
  admitPathName,
  admitQueryName,
  misplaced,
  refuseRepeats,
} from "./route-names.ts";
import type { Segment } from "./segment.ts";
import { isText } from "./text.ts";
import { segment } from "./url.ts";

/** A parameter that takes one whole name of a path. */
export interface PathParameter {
  readonly name: string;
  readonly codec: Codec;
}

/** One name of a route's path: a checked fixed name, or a parameter. */
export type PathPiece = { readonly fixed: Segment<"url"> } | PathParameter;

/** A parameter of a route's query. */
export interface QueryParameter {
  readonly name: string;
  readonly conversion: ConversionParts<Shape, Presence>;
}

/** What a route is made of. */
interface RouteParts {
  readonly path: ReadonlyArray<PathPiece>;
  readonly query: ReadonlyArray<QueryParameter>;
  readonly hasTrailingSlash: boolean;
}

/** The private key of a route's data, as in `Segment`. */
const contents: unique symbol = Symbol("hodos/Route");

/** A checked route whose names and value types are not known here. */
export interface AnyRoute {
  readonly [contents]: RouteParts;
}

/** The data behind a route. */
export const routeParts = (route: AnyRoute): RouteParts => route[contents];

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
  if (!isList(path)) return invalidDescription("path");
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
): Result<AnyRoute, InvalidRoute> => {
  const [before, after] = [routeParts(first), routeParts(second)];
  return before.hasTrailingSlash
    ? fail({ _tag: "EndsWithSlash" })
    : distinctRoute(
        before.path.concat(after.path),
        before.query.concat(after.query),
        after.hasTrailingSlash,
      );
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

const seal = ({ path, query, hasTrailingSlash }: RouteParts): AnyRoute =>
  Object.freeze({
    [contents]: Object.freeze({
      path: Object.freeze([...path]),
      query: Object.freeze([...query]),
      hasTrailingSlash,
    }),
  });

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

const nameOf = ({ name }: { readonly name: string }): string => name;

const invalidDescription = (
  part: "path" | "query",
): Result<never, InvalidRoute> => fail({ _tag: "InvalidDescription", part });

/** Reads the parameter name once so both checks see the same value. */
const admitPiece = (piece: unknown): Result<PathPiece, InvalidRoute> => {
  if (isText(piece)) return admitFixed(piece);
  if (!isPlainObject(piece)) return misplaced("");
  const name = piece["name"];
  if (!isText(name)) return misplaced("");
  const withConversion = (checked: string) =>
    admitPathConversion(checked, piece["as"]);
  return pipe(admitPathName(name), flatMap(withConversion));
};

const admitFixed = (name: string): Result<PathPiece, InvalidRoute> => {
  const invalidFixed = (reason: InvalidSegment<"url">): InvalidRoute => ({
    _tag: "InvalidFixedName",
    name,
    reason,
  });
  const fixedPiece = (fixed: Segment<"url">) => Object.freeze({ fixed });
  return pipe(segment(name), map(fixedPiece), mapError(invalidFixed));
};

/**
 * A path parameter occupies one whole name, such as `7` in `/users/7`.
 * It must be present and have one value. Every choice listed with `oneOf`
 * must fit there, so a choice like `"a/b"` refuses the description.
 */
const admitPathConversion = (
  name: string,
  value: unknown,
): Result<PathPiece, InvalidRoute> => {
  if (!isConversion(value)) return misplaced(name);
  const { codec, ...rest } = partsOf(value);
  const choices = all(codec.choices.map(segment));
  const parameter = () => Object.freeze({ name, codec });
  const invalidChoice = () => misplacedFault(name);
  return isPlain(rest)
    ? pipe(choices, map(parameter), mapError(invalidChoice))
    : misplaced(name);
};

const misplacedFault = (name: string): InvalidRoute => ({
  _tag: "MisplacedConversion",
  name,
});

/** Checks one entry of the described query. */
const admitParameter =
  (query: PlainObject) =>
  (key: string | symbol): Result<QueryParameter, InvalidRoute> => {
    if (!isText(key))
      return fail({ _tag: "InvalidParameterName", name: String(key) });
    const withConversion = (name: string) =>
      admitQueryConversion(name, query[name]);
    return pipe(admitQueryName(key), flatMap(withConversion));
  };

const admitQueryConversion = (
  name: string,
  value: unknown,
): Result<QueryParameter, InvalidRoute> => {
  if (!isConversion(value)) return misplaced(name);
  const conversion = partsOf(value);
  return conversion.isMisplaced
    ? misplaced(name)
    : succeed(Object.freeze({ name, conversion }));
};
