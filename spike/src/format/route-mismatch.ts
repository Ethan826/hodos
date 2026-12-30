import { pipe } from "../domain/flow.ts";
import {
  findFirstIndex,
  haveSameLength,
  isNonEmpty,
  length,
} from "../domain/list.ts";
import type { Option } from "../domain/option.ts";
import * as Options from "../domain/option.ts";
import type { Result } from "../domain/result.ts";
import { refuseFault } from "../domain/result.ts";
import { isParameter } from "../domain/route.ts";
import type { PathPiece } from "../domain/route-pieces.ts";
import { textOf } from "../domain/segment.ts";
import type { UnreadableRoute } from "./invalid-route-values.ts";

type Names = ReadonlyArray<string>;
type Pieces = ReadonlyArray<PathPiece>;

/** What every failure here begins with. */
const noMatch = { _tag: "NoMatch" } as const;

/**
 * Keeps the names of a URL if they are those of the route: as many names, each
 * fixed name exactly the same, and the slash at the end that the route has. A
 * parameter matches any name here, and its value is read later. On failure,
 * the result gives the first differing fixed name's position, the first
 * missing or extra name's position, or a trailing slash mismatch, in that
 * order. The failure can be shown to a visitor because it contains neither
 * text from the URL nor the name of the route.
 */
export const refuseMismatch =
  (path: Pieces, isSameEnd: boolean) =>
  (names: Names): Result<Names, UnreadableRoute> => {
    const checkLength = () => otherLength(path, names);
    const checkEnd = () => otherEnd(names, isSameEnd);
    const keepNames = () => names;
    return pipe(
      otherName(path, names),
      Options.orElse(checkLength),
      Options.orElse(checkEnd),
      refuseFault(keepNames),
    );
  };

/** The first fixed name that differs from the name in its place. */
const otherName = (path: Pieces, names: Names): Option<UnreadableRoute> => {
  const differsAt = (name: string, position: number) => {
    const piece = path[position];
    return piece !== undefined && !matches(piece, name);
  };
  const otherNameAt = (position: number): UnreadableRoute => ({
    ...noMatch,
    problem: "otherName",
    position,
  });
  return pipe(names, findFirstIndex(differsAt), Options.map(otherNameAt));
};

const matches = (piece: PathPiece, name: string): boolean =>
  isParameter(piece) || textOf(piece.fixed) === name;

/** The place after the last name of the shorter one, if one is shorter. */
const otherLength = (path: Pieces, names: Names): Option<UnreadableRoute> => {
  if (haveSameLength(names, path)) return Options.none();
  return length(names) < length(path)
    ? Options.some({ ...noMatch, problem: "tooShort", position: length(names) })
    : Options.some({ ...noMatch, problem: "tooLong", position: length(path) });
};

/**
 * Whether only one of the two ends with a slash. The root `/` ends with one in
 * every URL, so for a path with no names the slash says nothing.
 */
const otherEnd = (names: Names, isSameEnd: boolean): Option<UnreadableRoute> =>
  isSameEnd || !isNonEmpty(names)
    ? Options.none()
    : Options.some({ ...noMatch, problem: "trailingSlash" });
