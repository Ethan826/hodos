import type { Constructors } from "./constructors.ts";
import { flow } from "../domain/flow.ts";
import * as core from "../domain/native.ts";
import { pathOf } from "../domain/path-kind.ts";
import type { Path } from "../domain/path.ts";
import type { NativeRoot } from "../domain/start.ts";
import type { Anchor, Endpoint } from "../domain/target.ts";
import {
  checkedExtension,
  requireName,
  requireNames,
  requirePath,
} from "./checked.ts";

export { empty } from "../domain/native.ts";

/** Requires a path of this target. */
const requireOwnPath = /* @__PURE__ */ requirePath(
  /* @__PURE__ */ pathOf("native"),
);

/**
 * The relative directory reached through the names, in order. A value that
 * is not a list, or a list with a hole, throws a plain Error whose `cause`
 * has the code `NotAList`. An item that is not a name of this target gives
 * `NotAName`, with its position.
 */
export const directory: Constructors<"native">["directory"] =
  /* @__PURE__ */ flow(/* @__PURE__ */ requireNames("native"), core.directory);

/**
 * The relative file with one name. Append it to a directory. A value that is
 * not a name of this target throws a plain Error whose `cause` has the code
 * `NotAName`.
 */
export const file: Constructors<"native">["file"] = /* @__PURE__ */ flow(
  /* @__PURE__ */ requireName("native"),
  core.file,
);

/**
 * Adds a dot and the extension to a checked name. The suffix adds only
 * characters allowed in Windows names and ends in a letter or digit, so it
 * leaves no trailing dot or space. The check of the name already refused a
 * device name such as `NUL`.
 * The result can exceed the 255-byte limit of `uploadSegment`.
 *
 * An argument that is not an extension throws a plain Error whose `cause` has
 * the code `NotAnExtension`, and one that is not a name of this target gives
 * `NotAName`. Both are checked when the name arrives.
 */
export const withExtension: Constructors<"native">["withExtension"] =
  /* @__PURE__ */ checkedExtension("native");

/**
 * Describes the stored start: a slash, a drive or a share for an absolute
 * path, and `relative` for a relative one. The object is frozen. A value that
 * is not a path of a path service throws a plain Error whose `cause` has the
 * code `NotAPath`.
 */
export const rootOf = <A extends Anchor>(
  path: Path<"native", A, Endpoint<"native">>,
): NativeRoot<A> => core.rootOf(requireOwnPath(path));
