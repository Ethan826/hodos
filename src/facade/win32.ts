import { flow } from "../domain/flow.ts";
import { withExtension as extendName } from "../domain/segment.ts";
import {
  directoryFrom as readDirectory,
  share as readShare,
} from "../domain/win32.ts";
import { segment as readSegment } from "../domain/win32-names.ts";
import { parse as readPath } from "../format/win32-parse.ts";
import { parseLenient as readLenient } from "../format/win32-lenient.ts";
import {
  windowsSegment,
  shareFailure,
  windowsList,
  windowsPath,
} from "../format/public-failure.ts";
import type { Constructors } from "./constructors.ts";
import { safeReader, toSafe } from "./safe-result.ts";
import { dataOrThrow, throwingReader } from "./throwing.ts";

export { directory, drive, empty, file, rootOf } from "../domain/win32.ts";
export { render } from "../format/win32-render.ts";
export { safeUploadSegment, uploadSegment } from "./win32-upload.ts";

/** The constructors of this target. */
type ThisTarget = Constructors<"win32">;

export { extension, safeExtension } from "./extensions.ts";

/**
 * Adds a dot and the extension to a checked Windows name. The suffix adds
 * only characters allowed in Windows names and ends in a letter or digit,
 * so it leaves no trailing dot or space. The original name check would
 * already have refused a Windows device name.
 * The result can exceed the 255-byte limit of `uploadSegment`.
 */
export const withExtension: ThisTarget["withExtension"] = extendName<"win32">;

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
 * @see Microsoft, Naming Files, Paths, and Namespaces
 * https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file
 */
export const safeSegment: ThisTarget["safeSegment"] =
  /* @__PURE__ */
  flow(readSegment, /* @__PURE__ */ toSafe(windowsSegment));

/**
 * Makes a Windows name from text according to `safeSegment`.
 * An input that is not text gives `NotText`.
 * On refusal throws a plain Error whose `cause` is the failure returned by
 * `safeSegment` and whose message lists only the failure codes.
 */
export const segment: ThisTarget["segment"] = /* @__PURE__ */ flow(
  safeSegment,
  dataOrThrow,
);

/**
 * Checks each text as `safeSegment` does and makes the relative directory
 * reached through them, in order. Returns only the first failure, with
 * code `InvalidName`, its zero-based name position and the reason.
 * An empty list makes `empty`. An input that is not a list gives
 * `NotAList`, and so does a list with a hole, such as `new Array(3)`.
 */
export const safeDirectoryFrom: ThisTarget["safeDirectoryFrom"] =
  /* @__PURE__ */ flow(readDirectory, /* @__PURE__ */ toSafe(windowsList));

/**
 * Makes a relative directory from texts according to `safeDirectoryFrom`,
 * retaining `rel` and `dir` in the path type.
 * An input that is not a list, or that has a hole, gives `NotAList`.
 * On refusal throws a plain Error whose `cause` is the failure returned by
 * `safeDirectoryFrom` and whose message lists only the failure codes.
 */
export const directoryFrom: ThisTarget["directoryFrom"] = /* @__PURE__ */ flow(
  safeDirectoryFrom,
  dataOrThrow,
);

/**
 * Reads exactly the Windows texts that `win32.render` writes, with
 * backslashes and capital drive letters. Fully qualified drive and share
 * roots and relative paths are supported. The caller states the anchor
 * (absolute or relative) and endpoint (dir or file) and receives a path
 * of that type on success, or the first root, anchor, endpoint or name
 * failure, in that order.
 * An input that is not text gives `NotText`.
 */
export const safeParse = /* @__PURE__ */ safeReader<"win32">(
  readPath,
  windowsPath,
);

/**
 * Reads exactly the text that `win32.render` writes, keeping the requested
 * anchor and endpoint in the path type. An input that is not text gives
 * `NotText`. On refusal throws a plain Error whose `cause` is the failure
 * of `safeParse`, which has the full rules. The message lists only codes.
 */
export const parse = /* @__PURE__ */ throwingReader<"win32">(safeParse);

/**
 * Reads the text of a path as `safeParse` does, and also accepts `/` for a
 * backslash, a lower-case drive letter before `:\`, repeated separators after
 * a character other than backslash, one `.\` before a nonempty text
 * without a drive prefix, and a directory with no separator at the end.
 * Empty text and bare drive prefixes remain invalid. Dot segments are
 * refused. On success the path has the requested anchor and endpoint
 * in its type. An input that is not text gives `NotText`.
 */
export const safeParseLenient = /* @__PURE__ */ safeReader<"win32">(
  readLenient,
  windowsPath,
);

/**
 * Reads Windows text with the extra spellings accepted by
 * `safeParseLenient`, keeping the requested anchor and endpoint in the
 * path type. An input that is not text gives `NotText`.
 * On refusal throws a plain Error whose `cause` is the failure returned by
 * `safeParseLenient` and whose message lists only the failure codes.
 */
export const parseLenient =
  /* @__PURE__ */ throwingReader<"win32">(safeParseLenient);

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
 * whose reason has the code `NotText`.
 * @see Microsoft, Pipe Names
 * https://learn.microsoft.com/en-us/windows/win32/ipc/pipe-names
 * @see Microsoft, Mailslot Names
 * https://learn.microsoft.com/en-us/windows/win32/ipc/mailslot-names
 * @see Microsoft, IPC$ share and null session behavior in Windows
 * https://support.microsoft.com/help/3034016
 * @see Microsoft, Working across Windows and Linux file systems
 * https://learn.microsoft.com/en-us/windows/wsl/filesystems
 */
export const safeShare = /* @__PURE__ */ flow(
  readShare,
  /* @__PURE__ */ toSafe(shareFailure),
);

/**
 * Makes an absolute Windows share directory, preserving both spellings.
 * The server starts with an ASCII letter or digit. The rest can contain
 * ASCII letters, digits, dots, hyphens and underscores. The Windows
 * Subsystem for Linux server `wsl$` also passes in any ASCII letter case.
 * The share follows Windows name rules and refuses
 * the whole names `pipe`, `mailslot` and `IPC$` in any ASCII letter case.
 * Checks the server before the share.
 * A value other than text gives `InvalidServer` for the server or
 * `InvalidShareName` with reason `NotText` for the share.
 * On refusal throws a plain Error whose `cause` is the failure returned by
 * `safeShare` and whose message lists only the failure codes.
 */
export const share = /* @__PURE__ */ flow(safeShare, dataOrThrow);
