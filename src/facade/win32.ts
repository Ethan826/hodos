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
import { safeUploadFor } from "./safe-upload-segment.ts";
import { dataOrThrow, throwingReader } from "./throwing.ts";

export { directory, drive, empty, file, rootOf } from "../domain/win32.ts";
export { render } from "../format/win32-render.ts";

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
 * Checks an untrusted filename using the same rules on every target.
 * An input that is not text gives `NotText`.
 * Keeps the exact text or reports the first fault in this order.
 *
 * 1. More than 255 UTF-8 bytes. This fits ext4's limit and bounds the
 *    work of Unicode normalization.
 * 2. Anything `win32.segment` refuses, such as devices, streams or
 *    endings that Windows strips.
 * 3. Controls from `U+007F` to `U+009F` and line and paragraph separators
 *    `U+2028` and `U+2029`, which can affect terminals or break log lines.
 * 4. Unicode direction marks such as `U+202E`, which can make `.exe`
 *    appear to be `.jpg`.
 * 5. Invisible characters can hide a difference in `.git`. Joiners
 *    `U+200C` and `U+200D` can pass between characters in supported
 *    scripts. In emoji, `U+200D` can join two pictographs, including
 *    when the first has a skin tone or `U+FE0F`. The style selector
 *    `U+FE0F` can follow a pictograph or appear between a digit or `#`
 *    and the keycap mark `U+20E3`.
 * 6. Private-use characters and noncharacters. Cygwin uses `U+F03A`
 *    for a colon that Windows refuses in a filename.
 * 7. `⁄`, `∕`, `∖`, and the yen and won signs `¥`, `￥`, `₩` and `￦`.
 *    Windows can turn these into separators for older programs.
 * 8. Escapes of ASCII dots, separators, colons, controls, `%`, digits
 *    and letters `A` to `F`, using either `%` or `U+066A`. Also refuses
 *    the start of a character written in too many UTF-8 bytes, such as
 *    `%c0` or `%f0%80`, and `%u` followed by four hex digits.
 *    Decoding a percent sign or hex digit can create another escape.
 * 9. Names whose Unicode compatibility form (NFKC) contains `/`, `\`
 *    or an escape from rule 8, or consists of dots and spaces starting
 *    with a dot. A first character other than `.` that becomes `.` under
 *    NFKC also fails. This catches path syntax another program could uncover.
 * 10. An initial `.`, dash (including `−`), `~` or ASCII space. These can
 *     introduce hidden names, command options or home folders.
 * 11. Windows short names such as `PROGRA~1` or `GIT~1.TXT`. A stem of at
 *     most eight characters ending in `~` and ASCII digits, optionally
 *     followed by one dot and one to three characters, can alias a file.
 *
 * Some harmless names fail, including `.gitignore`, names with yen or
 * won signs, names with escaped percent signs, and Japanese names with
 * variant selectors. The byte limit allows fewer letters in scripts that
 * use several bytes per letter.
 *
 * The check looks only at the filename. The caller handles links, name
 * collisions, file contents and endings such as `.php` and `.exe`.
 * Escapes outside ASCII can pass. Check again after decoding or
 * otherwise converting a name.
 *
 * @see https://docs.kernel.org/filesystems/ext4/directory.html
 * @see https://www.unicode.org/reports/tr9/
 * @see https://www.unicode.org/reports/tr39/
 * @see https://www.unicode.org/reports/tr51/
 * @see https://cygwin.com/cygwin-ug-net/using-specialnames.html
 * @see
 * https://www.unicode.org/Public/MAPPINGS/VENDORS/MICSFT/WindowsBestFit/
 * @see https://www.unicode.org/reports/tr15/
 * @see
 * https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
 * @see https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file
 */
export const safeUploadSegment: ThisTarget["safeUploadSegment"] =
  /* @__PURE__ */ safeUploadFor("win32");

/**
 * Makes a name according to `safeUploadSegment`. On refusal throws a plain
 * `Error` whose `cause` is the safe failure and whose message lists its code.
 * An input that is not text gives `NotText`.
 */
export const uploadSegment: ThisTarget["uploadSegment"] = /* @__PURE__ */ flow(
  safeUploadSegment,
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
 * letters, digits, dots, hyphens or underscores. The share is a valid
 * Windows name other than the whole names `pipe`, `mailslot` and `IPC$` in
 * any mix of ASCII letter case.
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
 */
export const safeShare = /* @__PURE__ */ flow(
  readShare,
  /* @__PURE__ */ toSafe(shareFailure),
);

/**
 * Makes an absolute Windows share directory as `safeShare` does.
 * A value other than text gives `InvalidServer` for the server or
 * `InvalidShareName` with reason `NotText` for the share.
 * On refusal throws a plain Error whose `cause` is the failure returned by
 * `safeShare` and whose message lists only the failure codes.
 */
export const share = /* @__PURE__ */ flow(safeShare, dataOrThrow);
