import { flow } from "./flow.ts";
import type { SecondParameter } from "./invalid-zipper.ts";
import { secondParameter } from "./invalid-zipper.ts";
import { notAName } from "./name-kind.ts";
import type { Option } from "./option.ts";
import { none, some } from "./option.ts";
import { mapError } from "./result.ts";
import { isParameter, shownPiece } from "./route.ts";
import type { PathPiece } from "./route-pieces.ts";
import { admitPiece } from "./route-pieces.ts";
import { textOf } from "./segment.ts";
import type { NameKind } from "./tree-name.ts";
import { routeWord } from "./tree-name.ts";

/**
 * Every parameter uses the same key, so siblings allow at most one parameter.
 * A URL name cannot contain a slash, so a fixed name such as `"id"` has a
 * different key from the parameter `param("id", integer)`.
 *
 * A router pattern such as `/users/:id` omits the conversion. Two sibling
 * parameters would give the router competing patterns at the same position.
 */
const parameterKey = "/";

const keyOf = (piece: PathPiece): string =>
  isParameter(piece) ? parameterKey : textOf(piece.fixed);

/**
 * Two parameters match when their names and conversions match. The
 * conversion is compared by identity. Two calls to `oneOf("a")` give
 * different conversions even though they accept the same values.
 */
const isSame = (left: PathPiece, right: PathPiece): boolean =>
  isParameter(left) && isParameter(right)
    ? left.name === right.name && left.codec === right.codec
    : hasSameKey(left, right);

const hasSameKey = (left: PathPiece, right: PathPiece): boolean =>
  keyOf(left) === keyOf(right);

/** Names both of two parameters. Two fixed names are only a repeated name. */
const clash = (first: PathPiece, second: PathPiece): Option<SecondParameter> =>
  isParameter(first) && isParameter(second)
    ? some(secondParameter(first.name, second.name))
    : none();

/**
 * Reads a text as a fixed name, `":id"` included, and an object with a `name`
 * and a conversion as a parameter. `param` makes such an object. The position
 * in a route is only for the failure, which `routeKind` replaces, so any number
 * will do.
 */
const admit = (input: unknown) => admitPiece(input, 0);

/** The pieces of a route as the names of a tree. */
export const routeKind: NameKind<PathPiece> = /* @__PURE__ */ Object.freeze({
  word: routeWord,
  keyOf,
  isSame,
  clash,
  admit: /* @__PURE__ */ flow(admit, /* @__PURE__ */ mapError(notAName)),
  show: shownPiece,
});
