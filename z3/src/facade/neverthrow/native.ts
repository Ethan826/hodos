import type { Result } from "neverthrow";
import { flow } from "../../domain/flow.ts";
import type { AnyPath, Path } from "../../domain/path.ts";
import type { Segment } from "../../domain/segment.ts";
import type { Anchor, Endpoint } from "../../domain/target.ts";
import type {
  InvalidExtension,
  InvalidPath,
  InvalidSegment,
  InvalidText,
  UnwritablePath,
} from "../../format/coded-failure.ts";
import type { Extension } from "../../domain/extension.ts";
import * as core from "../native-paths.ts";
import * as upload from "./native-upload.ts";
import { toResult } from "./result.ts";
import type { NativePaths as CorePaths } from "../native-paths.ts";

/** Reads a path of the given anchor and end, or returns the first fault. */
type Read = <A extends Anchor, E extends Endpoint<"native">>(
  anchor: A,
  endpoint: E,
  text: string,
) => Result<Path<"native", A, E>, InvalidPath<"native">>;

interface NativeNames {
  /**
   * Checks a Windows name and preserves its exact text and case.
   * Refuses empty text, `.`, `..`, unpaired surrogates, `< > : " / \ | ? *`
   * and U+0000 to U+001F. Leading dots or spaces and U+007F to U+009F pass.
   * Next it refuses trailing dots or spaces. Last it refuses device names
   * `CON`, `PRN`, `AUX`, `NUL`, `CONIN$`, `CONOUT$`, and `COM` or `LPT`
   * followed by 1–9 or superscript 1, 2 or 3, in any case or before a dot.
   * Spaces before that dot also fail, as in `NUL .txt`. `COM0`, `COM10` and
   * `NULL` pass. Returns neverthrow's `Result` with `code` on refusal.
   * An input that is not text gives `NotText`.
   * This check gives no protection against links or filesystems that ignore
   * letter case or Unicode form.
   */
  readonly segment: (
    text: string,
  ) => Result<Segment<"native">, InvalidSegment<"native">>;
}

type NativeUpload = Readonly<typeof upload>;

interface NativeExtensions {
  /**
   * Checks an extension for one or more ASCII letters and digits, keeping
   * its case. Reports an empty extension or the first forbidden character,
   * with its zero-based UTF-16 index. An input that is not text gives
   * `NotText`.
   *
   * Reports failures in neverthrow's `Result` with a `code`.
   */
  readonly extension: (text: string) => Result<Extension, InvalidExtension>;
  /**
   * Adds a dot and the extension to a checked name. The suffix leaves no
   * trailing dot or space, and the original name already passed the Windows
   * device-name check. The result can exceed the 255-byte upload limit.
   */
  readonly withExtension: CorePaths["withExtension"];
}

interface NativeDirectories {
  /**
   * Checks each text as `segment` does and makes the relative directory
   * reached through them, in order. Returns only the first failure, with
   * code `InvalidName`, its zero-based name position and the reason.
   * An empty list makes `empty`. An input that is not a list gives
   * `NotAList`, and so does a list with a hole, such as `new Array(3)`.
   *
   * Reports failures in neverthrow's `Result` with a `code`.
   */
  readonly directoryFrom: (
    texts: ReadonlyArray<string>,
  ) => Result<Path<"native", "rel", "dir">, InvalidText<"native">>;
  /** Builds a relative directory from checked names in order. */
  readonly directory: CorePaths["directory"];
  /** Builds a relative file from one checked name. */
  readonly file: CorePaths["file"];
  /** The relative directory with no names, the identity for append. */
  readonly empty: CorePaths["empty"];
}

interface NativeReaders {
  /**
   * Reads the canonical POSIX or Windows spelling for the requested anchor
   * and endpoint. Both systems require Windows names so the names can move
   * between systems. Returns the first root, anchor, endpoint or name
   * failure, in that order.
   * An input that is not text gives `NotText`.
   *
   * Reports failures in neverthrow's `Result` with a `code`.
   */
  readonly parse: Read;
  /**
   * Reads the requested anchor and endpoint with the supplied system's
   * strict checks after accepting extra spellings. Both systems join
   * repeated separators after a name or dot, remove a leading current-
   * directory prefix before more text and accept a missing final directory
   * separator. Windows also accepts slash and lower-case drive letters.
   * Dot segments still fail. A Windows drive prefix stays intact.
   * An input that is not text gives `NotText`.
   *
   * Reports failures in neverthrow's `Result` with a `code`.
   */
  readonly parseLenient: Read;
}

/**
 * The path functions of one system. Refusals use neverthrow's
 * `Result` with `code`.
 */
export interface NativePaths
  extends
    NativeNames,
    NativeUpload,
    NativeExtensions,
    NativeDirectories,
    NativeReaders {
  /**
   * Writes canonical text in the supplied system's spelling. Returns
   * `InvalidRoot` when an absolute path has a root of the other system, and
   * `NotAPath` for a value that is not a native path.
   *
   * Reports failures in neverthrow's `Result` with a `code`.
   */
  readonly render: (path: AnyPath<"native">) => Result<string, UnwritablePath>;
  /**
   * Returns the frozen root description, with the anchor in its type.
   * A relative path has no root.
   */
  readonly rootOf: CorePaths["rootOf"];
}

const adapt = (paths: CorePaths): NativePaths => ({
  directory: paths.directory,
  empty: paths.empty,
  file: paths.file,
  withExtension: paths.withExtension,
  rootOf: paths.rootOf,
  segment: flow(paths.safeSegment, toResult),
  uploadSegment: upload.uploadSegment,
  extension: flow(paths.safeExtension, toResult),
  directoryFrom: flow(paths.safeDirectoryFrom, toResult),
  parse: (anchor, endpoint, text) =>
    toResult(paths.safeParse(anchor, endpoint, text)),
  parseLenient: (anchor, endpoint, text) =>
    toResult(paths.safeParseLenient(anchor, endpoint, text)),
  render: flow(paths.safeRender, toResult),
});
/**
 * Reads POSIX slash roots and relative paths with slash separators.
 * Uses Windows name rules so the names also work on Windows.
 */
export const posixPaths = /* @__PURE__ */ adapt(core.posixPaths);
/**
 * Reads fully qualified Windows drives, shares and relative paths with
 * backslashes. Uses Windows name rules, like the POSIX service.
 */
export const win32Paths = /* @__PURE__ */ adapt(core.win32Paths);
