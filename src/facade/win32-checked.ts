import type { Constructors } from "./constructors.ts";
import { flow } from "../domain/flow.ts";
import { pathOf } from "../domain/path-kind.ts";
import type { AnyPath, Path } from "../domain/path.ts";
import type { WindowsRoot } from "../domain/start.ts";
import type { Anchor, Endpoint } from "../domain/target.ts";
import * as core from "../domain/win32.ts";
import { rootFailure } from "../format/public-failure.ts";
import { readDrive } from "../format/win32-drive.ts";
import { render as write } from "../format/win32-render.ts";
import {
  checkedExtension,
  requireName,
  requireNames,
  requirePath,
} from "./checked.ts";
import { valueOrThrow } from "./throwing.ts";

export { empty } from "../domain/win32.ts";

/** Requires a path of this target. */
const requireOwnPath = /* @__PURE__ */ requirePath(
  /* @__PURE__ */ pathOf("win32"),
);

/**
 * The relative directory reached through the names, in order. A value that
 * is not a list, or a list with a hole, throws a plain Error whose `cause`
 * has the code `NotAList`. An item that is not a name of this target gives
 * `NotAName`, with its position.
 */
export const directory: Constructors<"win32">["directory"] =
  /* @__PURE__ */ flow(/* @__PURE__ */ requireNames("win32"), core.directory);

/**
 * The relative file with one name. Append it to a directory. A value that is
 * not a name of this target throws a plain Error whose `cause` has the code
 * `NotAName`.
 */
export const file: Constructors<"win32">["file"] = /* @__PURE__ */ flow(
  /* @__PURE__ */ requireName("win32"),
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
export const withExtension: Constructors<"win32">["withExtension"] =
  /* @__PURE__ */ checkedExtension("win32");

/**
 * Writes a Windows path in its unique canonical spelling, preserving the
 * drive or share root and the case of every name. It uses backslashes
 * between names and after a directory, and `.\` for the empty relative
 * directory. The rendered text must fit in a JavaScript string.
 *
 * A value that is not a path of this target throws a plain Error whose
 * `cause` has the code `NotAPath`.
 */
export const render: (path: AnyPath<"win32">) => string = /* @__PURE__ */ flow(
  requireOwnPath,
  write,
);

/**
 * Describes the root written in the path without consulting Windows.
 * A drive is named by a capital letter, and a share by its server and
 * shared folder. Relative paths have kind `"relative"`. Server and share
 * names retain their spelling, including letter case, and equality compares
 * them with that case. The returned object is frozen.
 *
 * A server name can be a NetBIOS name, DNS name or address, and can name
 * this computer (for example, `\\localhost\C$`).
 * https://learn.microsoft.com/en-us/dotnet/standard/io/file-path-formats
 *
 * When Windows connects to a share using SMB (the Windows file sharing
 * protocol), it automatically attempts to authenticate and send credential
 * information for the current user to the server.
 * https://attack.mitre.org/techniques/T1187/
 *
 * DNS names are case insensitive. Compare DNS names without letter case.
 * https://www.rfc-editor.org/rfc/rfc4343
 *
 * Windows can assign a drive letter to a network share, so a drive root
 * can refer to files on another computer.
 * See Microsoft, WNetAddConnection2W, linked in the README.
 *
 * A value that is not a Windows path throws a plain Error whose `cause` has
 * the code `NotAPath`.
 */
export const rootOf = <A extends Anchor>(
  path: Path<"win32", A, Endpoint<"win32">>,
): WindowsRoot<A> => core.rootOf(requireOwnPath(path));

/**
 * Makes the root directory of a drive from one capital ASCII letter. Any
 * other value throws a plain Error whose `cause` has the code `InvalidRoot`.
 */
export const drive = /* @__PURE__ */ flow(
  readDrive,
  /* @__PURE__ */ valueOrThrow(rootFailure),
);
