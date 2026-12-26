import type { Constructors } from "./constructors.ts";
import { flow } from "../domain/flow.ts";
import { pathOf } from "../domain/path-kind.ts";
import type { AnyPath } from "../domain/path.ts";
import * as core from "../domain/url.ts";
import { render as write } from "../format/url-render.ts";
import {
  checkedExtension,
  requireName,
  requireNames,
  requirePath,
} from "./checked.ts";

export { empty, root } from "../domain/url.ts";

/** Requires a path of this target. */
const requireOwnPath = /* @__PURE__ */ requirePath(
  /* @__PURE__ */ pathOf("url"),
);

/**
 * The relative directory reached through the names, in order. A value that
 * is not a list, or a list with a hole, throws a plain Error whose `cause`
 * has the code `NotAList`. An item that is not a name of this target gives
 * `NotAName`, with its position.
 */
export const directory: Constructors<"url">["directory"] = /* @__PURE__ */ flow(
  /* @__PURE__ */ requireNames("url"),
  core.directory,
);

/**
 * The relative file with one name. Append it to a directory. A value that is
 * not a name of this target throws a plain Error whose `cause` has the code
 * `NotAName`.
 */
export const file: Constructors<"url">["file"] = /* @__PURE__ */ flow(
  /* @__PURE__ */ requireName("url"),
  core.file,
);

/**
 * Adds a dot and the extension to a checked name. The suffix adds only
 * characters allowed in URL names and ends in a letter or digit,
 * so it leaves no trailing dot or space.
 * The result can exceed the 255-byte limit of `uploadSegment`.
 *
 * An argument that is not an extension throws a plain Error whose `cause` has
 * the code `NotAnExtension`, and one that is not a name of this target gives
 * `NotAName`. Both are checked when the name arrives.
 */
export const withExtension: Constructors<"url">["withExtension"] =
  /* @__PURE__ */ checkedExtension("url");

/**
 * Writes the unique URL pathname spelling, encoding each name once
 * (`é` becomes `%C3%A9`). Slash separates the names. The trailing slash
 * appears exactly when the path has the `trailingSlash` endpoint.
 * The empty relative path is `./` and the root is `/`.
 * The rendered text must fit in a JavaScript string.
 *
 * A value that is not a path of this target throws a plain Error whose
 * `cause` has the code `NotAPath`.
 */
export const render: (path: AnyPath<"url">) => string = /* @__PURE__ */ flow(
  requireOwnPath,
  write,
);
