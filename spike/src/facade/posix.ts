import { flow } from "../domain/flow.ts";
import {
  directoryFrom as readDirectory,
  segment as readSegment,
} from "../domain/posix.ts";
import { parse as readPath } from "../format/posix-parse.ts";
import { parseLenient as readLenient } from "../format/posix-lenient.ts";
import { commonSegment, posixPath } from "../format/public-failure.ts";
import { posixList } from "../format/list-failure.ts";
import type { Constructors } from "./constructors.ts";
import { safeReader, toSafe } from "./safe-result.ts";
import { safeUploadFor } from "./safe-upload-segment.ts";
import { dataOrThrow, throwingReader } from "./throwing.ts";

export {
  directory,
  empty,
  file,
  fromWin32,
  render,
  root,
  withExtension,
} from "./posix-checked.ts";

/** The constructors of this target. */
type ThisTarget = Constructors<"posix">;

export { extension, safeExtension } from "./extensions.ts";

/**
 * Checks a text and returns a POSIX name or its failure. Refuses empty
 * text, `.` and `..`, slash, NUL (U+0000) and unpaired surrogates.
 * An input that is not text gives `NotText`.
 * A valid name gives no protection against symbolic links, or file systems
 * that ignore letter case or Unicode form.
 */
export const safeSegment: ThisTarget["safeSegment"] =
  /* @__PURE__ */
  flow(readSegment, /* @__PURE__ */ toSafe(commonSegment));

/**
 * Makes a POSIX name from text according to `safeSegment`.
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
 * 12. `U+2800` (blank braille) and Unicode format characters (Cf) such as
 *     `U+FFF9`. The joiners that rule 5 permits pass, and so do the 13 signs
 *     that a font draws, such as the Arabic end of verse `U+06DD`. The
 *     JavaScript runtime's Unicode version decides which characters are in Cf.
 * 13. Other Unicode white space at the start, such as `U+00A0`.
 * 14. Unicode white space at the end, or three or more in a row. A long
 *     run can push an ending such as `.exe` out of view. `WhiteSpace` gives
 *     the run's zero-based UTF-16 start index. One or two white space
 *     characters inside a name pass.
 * 15. Names that become another path or a hidden name when an older Windows
 *     program converts them to its character set (a code page), also after
 *     Unicode normalization. `´`, `ˊ` and `U+1FFD` can become `/` and fail
 *     anywhere. `Š` can become `\`, and the accent `U+0301` can become `/`.
 *     They fail at the start, also as `S` or `Ｓ` with `U+030C` and as
 *     `U+0341`. `•`, `·` and `U+066C` can become dots. A name fails if it
 *     is one dot, or if a run of two or more dots has `Š`, `U+0301` or an
 *     end of the name on each side, as in `aŠ..Šb`. Spaces may follow the
 *     dots. It also fails if a letter, a digit or `_` follows one of them,
 *     or `…`, at the start, because `•htaccess` can become `.htaccess`. A
 *     character such as `：` can become a colon. It fails after one other
 *     character, as in `Q：a.txt`, unless that is a digit or a Chinese,
 *     Japanese or Korean character. Later in a name it passes, as in
 *     `議事録：最終.docx`.
 * 16. A leading tilde or hyphen, a short name from rule 11 or an escape
 *     from rule 8 can appear after Unicode normalization and conversion
 *     to a Windows code page. For example, `─rf` can become `-rf` and
 *     `GIT～1•TXT` can become `GIT~1.TXT`. `‰` counts as `%`, and characters
 *     such as `é`, `ƒ` and `∞` count as the letters or digits they can
 *     become. `a%2ƒb` fails because `%2f` can decode to a slash.
 *     `%7e` and `%2d` count as tilde and hyphen when checking the start
 *     and the short-name shape. `%7eroot` fails and `foo%7Ebar.txt` passes.
 *     `100‰.txt`, `1月～3月.xlsx` and `còn.txt` pass. A tilde written separately
 *     (U+0303) counts as `~`. `Niñ1.txt` with the single character `ñ` passes.
 * 17. `LookAlikeName` if NFKC produces a Windows device name, as it does
 *     from `ＮＵＬ` and `ＮＵＬ.txt`. `còn.txt` and `NUL•txt` pass, although
 *     an older Windows program can turn them into `con.txt` and `NUL.txt`.
 *
 * Some harmless names fail, including `Škoda.pdf`, `.gitignore`, `1～3.pdf`,
 * `─ notes.txt`, and names with yen or won signs, escaped percent signs,
 * Japanese variant selectors or three spaces in a row. The byte limit
 * allows fewer letters in scripts that use several bytes per letter.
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
  /* @__PURE__ */ safeUploadFor("posix");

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
  /* @__PURE__ */ flow(readDirectory, /* @__PURE__ */ toSafe(posixList));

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
 * Reads exactly the POSIX text that `posix.render` writes. The caller
 * specifies the anchor (absolute or relative) and endpoint (dir or file).
 * On success the path has that anchor and endpoint in its type.
 * Returns the first root, anchor, endpoint or name failure, in that order.
 * An input that is not text gives `NotText`.
 * Two leading slashes are refused because POSIX permits special meaning
 * there.
 * @see POSIX.1-2024, Base Definitions, sections 3.146 and 4.16
 * https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/
 */
export const safeParse = /* @__PURE__ */ safeReader<"posix">(
  readPath,
  posixPath,
);

/**
 * Reads exactly the text that `posix.render` writes, keeping the requested
 * anchor and endpoint in the path type. See `safeParse` for the full rules.
 * An input that is not text gives `NotText`.
 * On refusal throws a plain Error whose `cause` is the failure returned by
 * `safeParse` and whose message lists only the failure codes.
 */
export const parse = /* @__PURE__ */ throwingReader<"posix">(safeParse);

/**
 * Reads a path after joining repeated separators after a name or dot,
 * removing one initial `./` if something follows it, and adding a missing
 * directory separator. It then applies `safeParse` to the result, preserving
 * the requested anchor and endpoint in the type of a successful path.
 * It still refuses `..`, a dot between names, a separator after a file,
 * two separators at the start, and empty text.
 * An input that is not text gives `NotText`.
 */
export const safeParseLenient = /* @__PURE__ */ safeReader<"posix">(
  readLenient,
  posixPath,
);

/**
 * Reads POSIX text with the extra spellings accepted by `safeParseLenient`,
 * keeping the requested anchor and endpoint in the path type.
 * An input that is not text gives `NotText`.
 * On refusal throws a plain Error whose `cause` is the failure returned by
 * `safeParseLenient` and whose message lists only the failure codes.
 */
export const parseLenient =
  /* @__PURE__ */ throwingReader<"posix">(safeParseLenient);
