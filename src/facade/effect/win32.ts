import { tagDirectoryFailure } from "../tagged-failures.ts";
import type { Constructors } from "../constructors.ts";
import { flow } from "effect";
import { readExtension } from "../../domain/extension.ts";
import { withExtension as extendName } from "../../domain/segment.ts";
import * as upload from "../../features/upload-segment.ts";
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

export { directory, drive, empty, file, rootOf } from "../../domain/win32.ts";
export { render } from "../../format/win32-render.ts";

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
 */
export const ReducerAppend = /* @__PURE__ */ reducerAppendIn({
  directory,
  empty,
});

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
 * 12. `U+2800` (blank braille) and Unicode format characters (Cf) such as
 *     `U+FFF9`. The joiners that rule 5 permits pass, and so do the 13 signs
 *     that a font draws, such as the Arabic end of verse `U+06DD`. The
 *     JavaScript runtime's Unicode version decides which characters are in Cf.
 * 13. Other Unicode white space at the start, such as `U+00A0`.
 * 14. Unicode white space at the end, or three or more in a row. A long
 *     run can push an ending such as `.exe` out of view. `WhiteSpace` gives
 *     the run's zero-based UTF-16 start index. One or two white space
 *     characters inside a name pass.
 *
 * Some harmless names fail, including `.gitignore`, names with yen or
 * won signs, names with escaped percent signs, Japanese names with
 * variant selectors and names with three spaces in a row. The byte limit
 * allows fewer letters in scripts that use several bytes per letter.
 *
 * The check looks only at the filename. The caller handles links, name
 * collisions, file contents and endings such as `.php` and `.exe`.
 * Escapes outside ASCII can pass. Check again after decoding or
 * otherwise converting a name.
 *
 * Reports failures in Effect's `Result` with `_tag`.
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
export const uploadSegment = /* @__PURE__ */ flow(
  /* @__PURE__ */ upload.uploadSegment("win32"),
  toResult,
);

/**
 * Checks an extension for one or more ASCII letters and digits, keeping
 * its case. Reports an empty extension or the first forbidden character,
 * with its zero-based UTF-16 index. An input that is not text gives `NotText`.
 *
 * Reports failures in Effect's `Result` with `_tag`.
 */
export const extension = /* @__PURE__ */ flow(readExtension, toResult);

/**
 * Adds a dot and the extension to a checked Windows name. The suffix adds
 * only characters allowed in Windows names and ends in a letter or digit,
 * so it leaves no trailing dot or space. The original name check would
 * already have refused a Windows device name.
 * The result can exceed the 255-byte limit of `uploadSegment`.
 */
export const withExtension: Constructors<"win32">["withExtension"] =
  extendName<"win32">;
