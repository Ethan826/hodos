import { flow } from "./flow.ts";
import type { SecondParameter } from "./invalid-zipper.ts";
import { secondParameter } from "./invalid-zipper.ts";
import { notAName } from "./name-kind.ts";
import type { Option } from "./option.ts";
import { none, some } from "./option.ts";
import { mapError } from "./result.ts";
import { isParameter } from "./route.ts";
import type { PathPiece } from "./route-pieces.ts";
import { admitPiece } from "./route-pieces.ts";
import { textOf } from "./segment.ts";
import type { NameKind } from "./tree-name.ts";

/**
 * The key of every parameter. No fixed name has it, because a fixed name of a
 * URL never contains a slash. So the fixed name `userId` and the parameter
 * `userId` are apart.
 *
 * All parameters share the key, so one folder has at most one of them. A
 * router gets the pattern of a route without its conversions. So it cannot
 * tell two parameters apart in one place, whatever they accept, and not even
 * `param("a", oneOf("new"))` from `param("b", oneOf("old"))`.
 */
const parameterKey = "/";

const keyOf = (piece: PathPiece): string =>
  isParameter(piece) ? parameterKey : textOf(piece.fixed);

/**
 * Two parameters are the same if they have one name and one conversion. A
 * conversion holds functions, which cannot be compared, so it has to be the
 * very same one: `integer` is `integer`, but two calls of `oneOf("a")` give
 * two conversions.
 */
const isSame = (left: PathPiece, right: PathPiece): boolean =>
  isParameter(left) && isParameter(right)
    ? left.name === right.name && left.codec === right.codec
    : keyOf(left) === keyOf(right);

/** Names both of two parameters. Two fixed names are only a repeated name. */
const clash = (first: PathPiece, second: PathPiece): Option<SecondParameter> =>
  isParameter(first) && isParameter(second)
    ? some(secondParameter(first.name, second.name))
    : none();

/** Reads a text as a fixed name, and what `param` makes as a parameter. */
const admit = (input: unknown) => admitPiece(input, 0);

const show = (piece: PathPiece): unknown =>
  isParameter(piece) ? { parameter: piece.name } : textOf(piece.fixed);

/** The pieces of a route as the names of a tree. */
export const routeKind: NameKind<PathPiece> = /* @__PURE__ */ Object.freeze({
  word: "route",
  keyOf,
  isSame,
  clash,
  admit: /* @__PURE__ */ flow(admit, /* @__PURE__ */ mapError(notAName)),
  show,
});
