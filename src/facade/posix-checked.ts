import type { Constructors } from "./constructors.ts";
import { flow } from "../domain/flow.ts";
import { pathOf, relativePathOf } from "../domain/path-kind.ts";
import type { AnyPath, Path } from "../domain/path.ts";
import * as core from "../domain/posix.ts";
import type { Endpoint } from "../domain/target.ts";
import { render as write } from "../format/posix-render.ts";
import {
  checkedExtension,
  requireName,
  requireNames,
  requirePath,
} from "./checked.ts";
import { fromWin32 as convert } from "../features/from-win32.ts";

export { empty, root } from "../domain/posix.ts";

/** Requires a path of this target. */
const requireOwnPath = /* @__PURE__ */ requirePath(
  /* @__PURE__ */ pathOf("posix"),
);

/**
 * The relative directory reached through the names, in order. A value that
 * is not a list, or a list with a hole, throws a plain Error whose `cause`
 * has the code `NotAList`. An item that is not a name of this target gives
 * `NotAName`, with its position.
 */
export const directory: Constructors<"posix">["directory"] =
  /* @__PURE__ */ flow(/* @__PURE__ */ requireNames("posix"), core.directory);

/**
 * The relative file with one name. Append it to a directory. A value that is
 * not a name of this target throws a plain Error whose `cause` has the code
 * `NotAName`.
 */
export const file: Constructors<"posix">["file"] = /* @__PURE__ */ flow(
  /* @__PURE__ */ requireName("posix"),
  core.file,
);

/**
 * Adds a dot and the extension to a checked name. The suffix adds only
 * characters allowed in POSIX names and ends in a letter or digit,
 * so it leaves no trailing dot or space.
 * The result can exceed the 255-byte limit of `uploadSegment`.
 *
 * An argument that is not an extension throws a plain Error whose `cause` has
 * the code `NotAnExtension`, and one that is not a name of this target gives
 * `NotAName`. Both are checked when the name arrives.
 */
export const withExtension: Constructors<"posix">["withExtension"] =
  /* @__PURE__ */ checkedExtension("posix");

/**
 * Writes a POSIX path in its unique canonical spelling, with `/` between
 * names and after a directory, and `./` for the empty relative directory.
 * The rendered text must fit in a JavaScript string.
 *
 * A value that is not a path of this target throws a plain Error whose
 * `cause` has the code `NotAPath`.
 */
export const render: (path: AnyPath<"posix">) => string = /* @__PURE__ */ flow(
  requireOwnPath,
  write,
);

/** Requires a relative Windows path. */
const requireRelativeWindows = /* @__PURE__ */ requirePath(
  /* @__PURE__ */ relativePathOf("win32"),
);

/**
 * Converts a relative Windows path to POSIX, preserving its names and end.
 * Any other value throws a plain Error whose `cause` has the code `NotAPath`.
 */
export const fromWin32 = <E extends Endpoint<"win32">>(
  path: Path<"win32", "rel", E>,
): Path<"posix", "rel", E> => convert(requireRelativeWindows(path));
