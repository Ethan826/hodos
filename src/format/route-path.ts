import { flow, pipe } from "../domain/flow.ts";
import type { AnyPath } from "../domain/path.ts";
import { segmentsOf } from "../domain/path.ts";
import type { Result } from "../domain/result.ts";
import { all, flatMap, map, mapError } from "../domain/result.ts";
import type { AnyRoute } from "../domain/route.ts";
import { isParameter, routeParts } from "../domain/route.ts";
import type { PathPiece } from "../domain/route-pieces.ts";
import { textOf } from "../domain/segment.ts";
import type { UnreadableRoute } from "./invalid-route-values.ts";
import { emptyText } from "./render.ts";
import { refuseMismatch } from "./route-mismatch.ts";
import type { Entry, Values } from "./route-entries.ts";
import { toEntry, toValues } from "./route-entries.ts";
import { parseLenient as parsePath } from "./url-lenient.ts";

/**
 * Reads a path rooted at `/` with the lenient URL path reader. A valid
 * path must match the route's fixed names, number of names and trailing
 * slash before any path conversion runs.
 */
export const readPath = (
  route: AnyRoute,
  text: string,
): Result<Values, UnreadableRoute> => {
  const { path, hasTrailingSlash } = routeParts(route);
  const isClosed = text.endsWith("/");
  const endpoint = isClosed ? "trailingSlash" : "noTrailingSlash";
  const refuseOthers = refuseMismatch(path, isClosed === hasTrailingSlash);
  const invalidPath = flow(
    parsePath,
    mapError((reason): UnreadableRoute => ({ _tag: "InvalidPath", reason })),
  );
  return pipe(
    invalidPath("abs", endpoint, text),
    map(namesOf),
    flatMap(refuseOthers),
    flatMap(readNames(path)),
    map(toValues),
  );
};

const namesOf = (path: AnyPath<"url">) => segmentsOf(path).map(textOf);

/**
 * Reads the value of each parameter from the name in its place. It gives the
 * entries in the order of the route, or the fault of the first bad value.
 */
const readNames =
  (path: ReadonlyArray<PathPiece>) =>
  (
    names: ReadonlyArray<string>,
  ): Result<ReadonlyArray<Entry>, UnreadableRoute> => {
    const readAt = (piece: PathPiece, index: number) =>
      readPiece(piece, names[index]);
    return all(path.flatMap(readAt));
  };

/**
 * Reads one parameter's value. Fixed names have already matched and
 * contribute no value. `refuseMismatch` ensures that the text exists at this
 * position, so the default for an unchecked array index is never used.
 */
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
