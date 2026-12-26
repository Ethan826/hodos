import type { Codec, ConversionParts } from "./conversion.ts";
import type { Presence, Shape } from "./conversion.ts";
import { isConversion, isPlain, partsOf } from "./conversion.ts";
import { pipe } from "./flow.ts";
import type { InvalidRoute } from "./invalid-route.ts";
import type { InvalidSegment } from "./invalid-segment.ts";
import { isList, itemsOf } from "./list.ts";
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

/** Checks a description from the program and makes a route of it. */
export const describeRoute = (
  path: unknown,
  query: unknown,
): Result<AnyRoute, InvalidRoute> => {
  if (!isList(path)) return invalidDescription("path");
  if (!isPlainObject(query)) return invalidDescription("query");
  const withQuery = (pieces: ReadonlyArray<PathPiece>) =>
    pipe(
      all(ownNames(query).map(admitParameter(query))),
      flatMap(parameters => distinctRoute(pieces, parameters, false)),
    );
  return pipe(all(itemsOf(path).map(admitPiece)), flatMap(withQuery));
};

/**
 * Joins two routes. The first must not end with a slash, and no parameter
 * may be in both paths or in both queries.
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
  const hasTrailingSlash = parts.path.length > 0;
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

/** Checks one piece of the described path: a text or a parameter. */
const admitPiece = (piece: unknown): Result<PathPiece, InvalidRoute> => {
  if (isText(piece)) return admitFixed(piece);
  return isDescribedParameter(piece)
    ? pipe(
        admitPathName(piece.name),
        flatMap(name => admitPathConversion(name, piece.as)),
      )
    : misplaced("");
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

const isDescribedParameter = (
  piece: unknown,
): piece is { readonly name: string; readonly as: unknown } =>
  isPlainObject(piece) && isText(piece["name"]);

/** A path takes a conversion of one value whose listed texts are names. */
const admitPathConversion = (
  name: string,
  value: unknown,
): Result<PathPiece, InvalidRoute> => {
  if (!isConversion(value)) return misplaced(name);
  const { codec, ...rest } = partsOf(value);
  const choices = all(codec.choices.map(segment));
  const parameter = () => Object.freeze({ name, codec });
  return isPlain(rest)
    ? pipe(
        choices,
        map(parameter),
        mapError(() => misplacedFault(name)),
      )
    : misplaced(name);
};

const misplacedFault = (name: string): InvalidRoute => ({
  _tag: "MisplacedConversion",
  name,
});

/** Checks one entry of the described query. */
const admitParameter =
  (query: PlainObject) =>
  (key: string | symbol): Result<QueryParameter, InvalidRoute> =>
    isText(key)
      ? pipe(
          admitQueryName(key),
          flatMap(name => admitQueryConversion(name, query[name])),
        )
      : fail({ _tag: "InvalidParameterName", name: String(key) });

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
