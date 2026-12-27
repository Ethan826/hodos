import { tagDirectoryFailure } from "../tagged-failures.ts";
import type { ReaderEither } from "fp-ts/lib/ReaderEither.js";
import { flow } from "fp-ts/lib/function.js";
import * as native from "../../domain/native.ts";
import { readExtension } from "../../domain/extension.ts";
import type { AnyPath, Path } from "../../domain/path.ts";
import type { Anchor, Endpoint } from "../../domain/target.ts";
import * as upload from "../../features/upload-segment.ts";
import type { InvalidPath, UnwritablePath } from "../../format/invalid-path.ts";
import type { NativeFormat } from "../../format/native.ts";
import { posixNative, win32Native } from "../../format/native-systems.ts";
import { toEither } from "./either.ts";
import { eqPathOf } from "./eq.ts";
import { monoidDirectoryIn } from "./monoid.ts";

const service: unique symbol = Symbol("hodos/PathsService");

/** The system's way to read and write paths, supplied by the environment. */
export interface PathsService {
  readonly [service]: NativeFormat;
}

/** Work that needs a `PathsService` and can fail. */
type Using<Failure, Value> = ReaderEither<PathsService, Failure, Value>;

const provide = (format: NativeFormat): PathsService => ({
  [service]: format,
});

/** Reads and writes paths as POSIX does. */
export const PosixPathsProvider = /* @__PURE__ */ provide(posixNative);
/** Reads and writes paths as Windows does. */
export const Win32PathsProvider = /* @__PURE__ */ provide(win32Native);

/**
 * Reads the canonical POSIX or Windows spelling for the requested anchor
 * and endpoint. Both systems require Windows names so the names can move
 * between systems. Returns the first root, anchor, endpoint or name
 * failure, in that order.
 * An input that is not text gives `NotText`.
 *
 * Give the anchor and endpoint first, then the text.
 * The resulting reader takes a supplied `PathsService`.
 * Reports failures in `Either` with a `_tag` on the left.
 */
export const parse =
  <A extends Anchor, E extends Endpoint<"native">>(anchor: A, endpoint: E) =>
  (text: string): Using<InvalidPath<"native">, Path<"native", A, E>> =>
  ({ [service]: format }) =>
    toEither(format.parse(anchor, endpoint, text));
/**
 * Reads the requested anchor and endpoint with the supplied system's
 * strict checks after accepting extra spellings. Both systems join
 * repeated separators after a name or dot, remove a leading current-
 * directory prefix before more text and accept a missing final directory
 * separator. Windows also accepts slash and lower-case drive letters.
 * Dot segments still fail. A Windows drive prefix stays intact.
 * An input that is not text gives `NotText`.
 *
 * Give the anchor and endpoint first, then the text.
 * The resulting reader takes a supplied `PathsService`.
 * Reports failures in `Either` with a `_tag` on the left.
 */
export const parseLenient =
  <A extends Anchor, E extends Endpoint<"native">>(anchor: A, endpoint: E) =>
  (text: string): Using<InvalidPath<"native">, Path<"native", A, E>> =>
  ({ [service]: format }) =>
    toEither(format.parseLenient(anchor, endpoint, text));
/**
 * Writes canonical text in the supplied system's spelling. Returns
 * `InvalidRoot` when an absolute path has a root of the other system, and
 * `NotAPath` for a value that is not a native path.
 *
 * The resulting reader takes a supplied `PathsService`.
 * Reports failures in `Either` with a `_tag` on the left.
 */
export const render =
  (path: AnyPath<"native">): Using<UnwritablePath, string> =>
  ({ [service]: format }) =>
    toEither(format.render(path));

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
 * Reports failures in `Either` with a `_tag` on the left.
 *
 * @see Microsoft, Naming Files, Paths, and Namespaces
 * https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file
 */
export const segment = /* @__PURE__ */ flow(native.segment, toEither);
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
 * Reports failures in `Either` with a `_tag` on the left.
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
  /* @__PURE__ */ upload.uploadSegment("native"),
  toEither,
);
/**
 * Checks an extension for one or more ASCII letters and digits, keeping
 * its case. Reports an empty extension or the first forbidden character,
 * with its zero-based UTF-16 index. An input that is not text gives `NotText`.
 *
 * Reports failures in `Either` with a `_tag` on the left.
 */
export const extension = /* @__PURE__ */ flow(readExtension, toEither);
/**
 * Checks each text as `segment` does and makes the relative directory
 * reached through them, in order. Returns only the first failure, with
 * tag `InvalidName`, its zero-based name position and the reason.
 * An empty list makes `empty`. An input that is not a list gives
 * `NotAList`, and so does a list with a hole, such as `new Array(3)`.
 *
 * Reports failures in `Either` with a `_tag` on the left.
 */
export const directoryFrom = /* @__PURE__ */ flow(
  native.directoryFrom,
  /* @__PURE__ */ tagDirectoryFailure<"native">(),
  toEither,
);
export {
  directory,
  empty,
  file,
  rootOf,
  withExtension,
} from "../native-checked.ts";
/**
 * Appends relative native directories in order, with `empty` as the
 * identity on either side.
 * A value that is not a relative directory of this target throws a plain
 * Error whose `cause` has the code `NotAPath`.
 */
export const MonoidDirectory = /* @__PURE__ */ monoidDirectoryIn({
  empty: native.empty,
});

/**
 * The equality of native paths.
 * A value that is not a path, and two paths of different targets, throw a
 * plain Error whose `cause` has the code `NotAPath`.
 */
export const EqPath = /* @__PURE__ */ eqPathOf<"native">();
