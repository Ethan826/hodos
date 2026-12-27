import { flow, pipe } from "../domain/flow.ts";
import { haveSameLength, isNonEmpty, length } from "../domain/list.ts";
import type { Option } from "../domain/option.ts";
import * as Options from "../domain/option.ts";
import type { Result } from "../domain/result.ts";
import { flip, fromOption } from "../domain/result.ts";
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
 * parameter matches any name here, and its value is read later. Otherwise the
 * failure says where the two part. It has no text of the URL and none of the
 * route, because a program can send it to a visitor.
 */
export const refuseMismatch =
  (path: Pieces, hasExpectedSlash: boolean) =>
  (names: Names): Result<Names, UnreadableRoute> => {
    const problems = [
      otherName(path, names),
      otherLength(path, names),
      otherEnd(names, hasExpectedSlash),
    ];
    return pipe(
      Options.firstSomeOf(problems),
      flow(
        fromOption(() => names),
        flip,
      ),
    );
  };

/** The first fixed name that differs from the name in its place. */
const otherName = (path: Pieces, names: Names): Option<UnreadableRoute> => {
  const differsAt = (name: string, position: number) => {
    const piece = path[position];
    return piece !== undefined && !matches(piece, name) ? [position] : [];
  };
  const [first] = names.flatMap(differsAt);
  const otherNameAt = (position: number): UnreadableRoute => ({
    ...noMatch,
    problem: "otherName",
    position,
  });
  return pipe(Options.fromNullishOr(first), Options.map(otherNameAt));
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
const otherEnd = (
  names: Names,
  hasExpectedSlash: boolean,
): Option<UnreadableRoute> =>
  hasExpectedSlash || !isNonEmpty(names)
    ? Options.none()
    : Options.some({ ...noMatch, problem: "trailingSlash" });
