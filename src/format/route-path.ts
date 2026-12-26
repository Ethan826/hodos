import { flow, pipe } from "../domain/flow.ts";
import { haveSameLength, isNonEmpty } from "../domain/list.ts";
import { segmentsOf } from "../domain/path.ts";
import type { Result } from "../domain/result.ts";
import { all, filterOrFail, flatMap, map, mapError } from "../domain/result.ts";
import type { AnyRoute, PathPiece } from "../domain/route.ts";
import { isParameter, routeParts } from "../domain/route.ts";
import { textOf } from "../domain/segment.ts";
import type { UnreadableRoute } from "./invalid-route-values.ts";
import { emptyText } from "./render.ts";
import type { Entry, Values } from "./route-entries.ts";
import { toEntry, toValues } from "./route-entries.ts";
import { parseLenient as parsePath } from "./url-lenient.ts";

const noMatch = (): UnreadableRoute => ({ _tag: "NoMatch" });

/** Reads the names of a path and gives them to the route's pieces. */
export const readPath = (
  route: AnyRoute,
  text: string,
): Result<Values, UnreadableRoute> => {
  const { path, hasTrailingSlash } = routeParts(route);
  const isClosed = text.endsWith("/");
  const endpoint = isClosed ? "trailingSlash" : "noTrailingSlash";
  const invalidPath = flow(
    parsePath,
    mapError((reason): UnreadableRoute => ({ _tag: "InvalidPath", reason })),
  );
  const isRouteLike = (names: ReadonlyArray<string>) =>
    haveSameLength(names, path)
    && (!isNonEmpty(names) || isClosed === hasTrailingSlash)
    && path.every((piece, index) => matches(piece, names[index]));
  const readNames = (names: ReadonlyArray<string>) =>
    all(path.flatMap((piece, index) => readPiece(piece, names[index])));
  return pipe(
    pipe(
      invalidPath("abs", endpoint, text),
      map(found => segmentsOf(found).map(textOf)),
      filterOrFail(isRouteLike, noMatch),
    ),
    flatMap(readNames),
    map(toValues),
  );
};

const matches = (piece: PathPiece, name: string | undefined): boolean =>
  isParameter(piece) || textOf(piece.fixed) === name;

/** The value of a parameter, or nothing for a fixed name. */
const readPiece = (
  piece: PathPiece,
  text = emptyText,
): ReadonlyArray<Result<Entry, UnreadableRoute>> => {
  if (!isParameter(piece)) return [];
  const { name, codec } = piece;
  const invalid = (expected: string): UnreadableRoute => ({
    _tag: "InvalidPathValue",
    name,
    expected,
  });
  return [pipe(codec.read(text), map(toEntry(name)), mapError(invalid))];
};
