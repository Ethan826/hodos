import { tagDirectoryFailure } from "../tagged-failures.ts";
import { flow } from "effect";
import { readExtension } from "../../domain/extension.ts";
import {
  directory,
  directoryFrom as directoryFromCore,
  empty,
  share as shareCore,
} from "../../domain/win32.ts";
import { segment as segmentCore } from "../../domain/win32-names.ts";
import * as lenient from "../../format/win32-lenient.ts";
import { parse as parseCore } from "../../format/win32-parse.ts";
import { render } from "../../format/win32-render.ts";
import { reducerAppendIn } from "./reducer.ts";
import { toResult } from "./result.ts";
import { pathFromStringIn, segmentFromStringIn } from "./schema.ts";

export {
  directory,
  drive,
  empty,
  file,
  render,
  rootOf,
  withExtension,
} from "../win32-checked.ts";

export { uploadSegment } from "./win32-upload.ts";

/**
 * Checks a Windows name, returning its original text as a name or its
 * failure. Names that differ only in letter case are different here.
 * Refuses empty names, `.` and `..`, unpaired surrogates, `< > : " / \ | ? *`
 * and U+0000 to U+001F. U+007F to U+009F are allowed.
 *
 * Refuses trailing dots or spaces, which the Windows shell does not
 * support even if the file system does. Leading dots or spaces are allowed.
 * Windows reserves `CON`, `PRN`, `AUX`, `NUL`, and `COM` and `LPT` followed by
 * 1–9 or superscript 1, 2 or 3, in any letter case. Hodos also reserves
 * `CONIN$` and `CONOUT$`. These names are also refused before a dot,
 * including with spaces before the dot (`NUL .txt`). `COM0`, `COM10` and
 * `NULL` are allowed. Common name faults come first, then trailing dots
 * or spaces, then reserved names.
 *
 * An input that is not text gives `NotText`.
 * A valid name gives no protection against symbolic links or file systems
 * that ignore letter case or Unicode form.
 *
 * Reports failures in Effect's `Result` with `_tag`.
 *
 * @see Microsoft, Naming Files, Paths, and Namespaces
 * https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file
 */
export const segment = /* @__PURE__ */ flow(segmentCore, toResult);

/**
 * Checks each text as `segment` does and makes the relative directory
 * reached through them, in order. Returns only the first failure, with
 * tag `InvalidName`, its zero-based name position and the reason.
 * An empty list makes `empty`. An input that is not a list gives
 * `NotAList`, and so does a list with a hole, such as `new Array(3)`.
 *
 * Reports failures in Effect's `Result` with `_tag`.
 */
export const directoryFrom = /* @__PURE__ */ flow(
  directoryFromCore,
  /* @__PURE__ */ tagDirectoryFailure<"win32">(),
  toResult,
);

/**
 * Returns a share root or the first failure, preserving the spelling
 * of the server and share in the root.
 * The server starts with an ASCII letter or digit, followed by ASCII
 * letters, digits, dots, hyphens or underscores. The one other server is
 * `wsl$`, in any mix of ASCII letter case. Windows shows the files of a
 * Linux distribution below it (for example, `\\wsl$\Ubuntu\home\`).
 * The share is a valid Windows name other than the whole names `pipe`,
 * `mailslot` and `IPC$` in any mix of ASCII letter case.
 *
 * Named pipes and mailslots carry messages between programs (for example,
 * `\\server\pipe\name` and `\\.\mailslot\name`). `IPC$` is the share through
 * which Windows reaches the named pipes of a server. Hodos refuses these
 * names as share roots because they identify message channels. `IPC$` stays
 * a valid name for a file or directory.
 * A server fault precedes a share name fault. A server that is not text
 * gives `InvalidServer`. A share that is not text gives `InvalidShareName`,
 * whose reason has the tag `NotText`.
 *
 * Reports failures in Effect's `Result` with `_tag`.
 *
 * @see Microsoft, Pipe Names
 * https://learn.microsoft.com/en-us/windows/win32/ipc/pipe-names
 * @see Microsoft, Mailslot Names
 * https://learn.microsoft.com/en-us/windows/win32/ipc/mailslot-names
 * @see Microsoft, IPC$ share and null session behavior in Windows
 * https://support.microsoft.com/help/3034016
 * @see Microsoft, Working across Windows and Linux file systems
 * https://learn.microsoft.com/en-us/windows/wsl/filesystems
 */
export const share = /* @__PURE__ */ flow(shareCore, toResult);

/**
 * Reads exactly the Windows texts that `win32.render` writes, with
 * backslashes and capital drive letters. Fully qualified drive and share
 * roots and relative paths are supported. The caller states the anchor
 * (absolute or relative) and endpoint (dir or file) and receives a path
 * of that type on success, or the first root, anchor, endpoint or name
 * failure, in that order.
 * An input that is not text gives `NotText`.
 *
 * Reports failures in Effect's `Result` with `_tag`.
 */
export const parse = /* @__PURE__ */ flow(parseCore, toResult);

/**
 * Reads the text of a path as `parse` does, and also accepts `/` for a
 * backslash, a lower-case drive letter before `:\`, repeated separators after
 * a character other than backslash, one `.\` before a nonempty text
 * without a drive prefix, and a directory with no separator at the end.
 * Empty text and bare drive prefixes remain invalid. Dot segments are
 * refused. On success the path has the requested anchor and endpoint
 * in its type. An input that is not text gives `NotText`.
 *
 * Reports failures in Effect's `Result` with `_tag`.
 */
export const parseLenient = /* @__PURE__ */ flow(
  lenient.parseLenient,
  toResult,
);

/**
 * Builds a schema for the requested anchor and endpoint. Decoding uses the
 * strict `parse` format and reports the fields of its failure. Encoding
 * accepts paths of the requested target, anchor and endpoint, including
 * spread copies, and writes their canonical text.
 */
export const PathFromString = /* @__PURE__ */ pathFromStringIn({
  target: "win32",
  parse: parseCore,
  render,
});

/**
 * Decodes a name under the same rules as `segment`, reporting the fields
 * of a refusal. Encoding accepts names of this target, including spread
 * copies, and writes their exact original text.
 */
export const SegmentFromString = /* @__PURE__ */ segmentFromStringIn(
  "win32",
  segmentCore,
);

/**
 * Appends relative directories of this target in input order.
 * An empty iterable produces `empty`, the identity on either side.
 * A value that is not a relative directory of this target throws a plain
 * Error whose `cause` has the code `NotAPath`. `combineAll` takes an array, a
 * `Set` or any other iterable but a text. Another value, or an array with a
 * hole, such as `new Array(3)`, gives the code `NotAList`.
 */
export const ReducerAppend = /* @__PURE__ */ reducerAppendIn({
  directory,
  empty,
});

/**
 * Checks an extension for one or more ASCII letters and digits, keeping
 * its case. Reports an empty extension or the first forbidden character,
 * with its zero-based UTF-16 index. An input that is not text gives `NotText`.
 *
 * Reports failures in Effect's `Result` with `_tag`.
 */
export const extension = /* @__PURE__ */ flow(readExtension, toResult);
