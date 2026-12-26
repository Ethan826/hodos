import { flow, pipe } from "../domain/flow.ts";
import { haveSameLength, isNonEmpty } from "../domain/list.ts";
import type { AnyPath } from "../domain/path.ts";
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
  const hasExpectedSlash = isClosed === hasTrailingSlash;
  const invalidPath = flow(
    parsePath,
    mapError((reason): UnreadableRoute => ({ _tag: "InvalidPath", reason })),
  );
  return pipe(
    invalidPath("abs", endpoint, text),
    map(namesOf),
    filterOrFail(matchesRoute(path, hasExpectedSlash), noMatch),
    flatMap(readNames(path)),
    map(toValues),
  );
};

const namesOf = (path: AnyPath<"url">) => segmentsOf(path).map(textOf);

/** The root `/` already has its separator and has no trailing slash flag. */
const matchesRoute =
  (path: ReadonlyArray<PathPiece>, hasExpectedSlash: boolean) =>
  (names: ReadonlyArray<string>): boolean => {
    const matchesName = (piece: PathPiece, index: number) =>
      matches(piece, names[index]);
    return (
      haveSameLength(names, path)
      && (!isNonEmpty(names) || hasExpectedSlash)
      && path.every(matchesName)
    );
  };
const readNames =
  (path: ReadonlyArray<PathPiece>) => (names: ReadonlyArray<string>) => {
    const readAt = (piece: PathPiece, index: number) =>
      readPiece(piece, names[index]);
    return all(path.flatMap(readAt));
  };

const matches = (piece: PathPiece, name: string | undefined): boolean =>
  isParameter(piece) || textOf(piece.fixed) === name;

/**
 * Reads one parameter's value. Fixed names have already matched and
 * contribute no value. The length check ensures the text exists at this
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
