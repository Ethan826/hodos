import { tagDirectoryFailure } from "../tagged-failures.ts";
import type { ReaderEither } from "fp-ts/lib/ReaderEither.js";
import { flow } from "fp-ts/lib/function.js";
import * as native from "../../domain/native.ts";
import { readExtension } from "../../domain/extension.ts";
import type { AnyPath, Path } from "../../domain/path.ts";
import type { Anchor, Endpoint } from "../../domain/target.ts";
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
