import { tagDirectoryFailure } from "../tagged-failures.ts";
import type { Reducer, Result } from "effect";
import { flow } from "effect";
import {
  directoryFrom as directoryFromCore,
  empty,
  segment as segmentCore,
} from "../../domain/native.ts";
import type { Extension, InvalidExtension } from "../../domain/extension.ts";
import { readExtension } from "../../domain/extension.ts";
import type { InvalidSegment } from "../../domain/invalid-segment.ts";
import type { InvalidText } from "../tagged-failures.ts";
import type { AnyPath, Path } from "../../domain/path.ts";
import type { RelativeDirectory } from "../../domain/path-instances.ts";
import type { Segment } from "../../domain/segment.ts";
import type { NativeRoot } from "../../domain/start.ts";
import type { Anchor, Endpoint } from "../../domain/target.ts";
import type { InvalidPath, UnwritablePath } from "../../format/invalid-path.ts";
import type { NativeFormat } from "../../format/native.ts";
import { posixNative, win32Native } from "../../format/native-systems.ts";
import { directory, file, rootOf, withExtension } from "../native-checked.ts";
import * as upload from "./native-upload.ts";
import { reducerAppendIn } from "./reducer.ts";
import { toResult } from "./result.ts";

/** Reads a path of the given anchor and end, or returns the first fault. */
type Read = <A extends Anchor, E extends Endpoint<"native">>(
  anchor: A,
  endpoint: E,
  text: string,
) => Result.Result<Path<"native", A, E>, InvalidPath<"native">>;

interface NativeNames {
  /**
   * Checks a Windows name and preserves its exact text and case.
   * Refuses empty text, `.`, `..`, unpaired surrogates, `< > : " / \ | ? *`
   * and U+0000 to U+001F. Leading dots or spaces and U+007F to U+009F pass.
   * Next it refuses trailing dots or spaces. Last it refuses device names
   * `CON`, `PRN`, `AUX`, `NUL`, `CONIN$`, `CONOUT$`, and `COM` or `LPT`
   * followed by 1–9 or superscript 1, 2 or 3, in any case or before a dot.
   * Spaces before that dot also fail, as in `NUL .txt`. `COM0`, `COM10` and
   * `NULL` pass. Returns Effect's `Result` with `_tag` on refusal.
   * An input that is not text gives `NotText`.
   * This check gives no protection against links or filesystems that ignore
   * letter case or Unicode form.
   */
  readonly segment: (
    text: string,
  ) => Result.Result<Segment<"native">, InvalidSegment<"native">>;
}

type NativeUpload = Readonly<typeof upload>;

interface NativeExtensions {
  /**
   * Checks an extension for one or more ASCII letters and digits, keeping
   * its case. Reports an empty extension or the first forbidden character,
   * with its zero-based UTF-16 index. An input that is not text gives
   * `NotText`.
   *
   * Reports failures in Effect's `Result` with a `_tag`.
   */
  readonly extension: (
    text: string,
  ) => Result.Result<Extension, InvalidExtension>;
  /**
   * Adds a dot and the extension to a checked Windows name. The suffix adds
   * only characters allowed in Windows names and ends in a letter or digit,
   * so it leaves no trailing dot or space. The original name check would
   * already have refused a Windows device name.
   * The result can exceed the 255-byte limit of `uploadSegment`.
   */
  readonly withExtension: (
    extension: Extension,
  ) => (name: Segment<"native">) => Segment<"native">;
}

interface NativeDirectories {
  /**
   * Checks each text as `segment` does and makes the relative directory
   * reached through them, in order. Returns only the first failure, with
   * tag `InvalidName`, its zero-based name position and the reason.
   * An empty list makes `empty`. An input that is not a list gives
   * `NotAList`, and so does a list with a hole, such as `new Array(3)`.
   *
   * Reports failures in Effect's `Result` with a `_tag`.
   */
  readonly directoryFrom: (
    texts: ReadonlyArray<string>,
  ) => Result.Result<Path<"native", "rel", "dir">, InvalidText<"native">>;
  /**
   * Builds a relative directory from checked names in order.
   * An empty list gives the relative directory `empty`.
   */
  readonly directory: (
    names: ReadonlyArray<Segment<"native">>,
  ) => Path<"native", "rel", "dir">;
  /**
   * Builds a relative file from one checked name.
   */
  readonly file: (name: Segment<"native">) => Path<"native", "rel", "file">;
  /**
   * The relative directory with no names. Appending it changes no path.
   */
  readonly empty: Path<"native", "rel", "dir">;
}

interface NativeReducer {
  /**
   * Appends relative native directories in order. An empty iterable
   * gives `empty`, the identity on either side.
   * A value that is not a relative directory of this target throws a plain
   * Error whose `cause` has the code `NotAPath`. `combineAll` takes an array,
   * a `Set` or any other iterable but a text. Another value, or an array with
   * a hole, such as `new Array(3)`, gives the code `NotAList`.
   */
  readonly ReducerAppend: Reducer.Reducer<RelativeDirectory<"native">>;
}

interface NativeReaders {
  /**
   * Reads the canonical POSIX or Windows spelling for the requested anchor
   * and endpoint. Both systems require Windows names so the names can move
   * between systems. Returns the first root, anchor, endpoint or name
   * failure, in that order.
   * An input that is not text gives `NotText`.
   *
   * Reports failures in Effect's `Result` with a `_tag`.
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
   * Reports failures in Effect's `Result` with a `_tag`.
   */
  readonly parseLenient: Read;
}

/**
 * The path functions of one system. Refusals use Effect's `Result` with `_tag`.
 */
export interface NativePaths
  extends
    NativeNames,
    NativeUpload,
    NativeExtensions,
    NativeDirectories,
    NativeReducer,
    NativeReaders {
  /**
   * Writes canonical text in the supplied system's spelling. Returns
   * `InvalidRoot` when an absolute path has a root of the other system, and
   * `NotAPath` for a value that is not a native path.
   *
   * Reports failures in Effect's `Result` with a `_tag`.
   */
  readonly render: (
    path: AnyPath<"native">,
  ) => Result.Result<string, UnwritablePath>;
  /**
   * Returns the frozen root description, preserving the anchor in its type.
   * A relative path has no root.
   */
  readonly rootOf: <A extends Anchor>(
    path: Path<"native", A, Endpoint<"native">>,
  ) => NativeRoot<A>;
}

const service = (format: NativeFormat): NativePaths => ({
  segment: flow(segmentCore, toResult),
  uploadSegment: upload.uploadSegment,
  extension: flow(readExtension, toResult),
  withExtension,
  directoryFrom: flow(
    directoryFromCore,
    tagDirectoryFailure<"native">(),
    toResult,
  ),
  directory,
  file,
  empty,
  parse: flow(format.parse, toResult),
  parseLenient: flow(format.parseLenient, toResult),
  render: flow(format.render, toResult),
  rootOf,
  ReducerAppend: reducerAppendIn({ directory, empty }),
});

/**
 * Reads POSIX slash roots and relative paths with slash separators.
 * Uses Windows name rules so the names also work on Windows.
 */
export const posixPaths = /* @__PURE__ */ service(posixNative);
/**
 * Reads fully qualified Windows drives, shares and relative paths with
 * backslashes. Uses Windows name rules, like the POSIX service.
 */
export const win32Paths = /* @__PURE__ */ service(win32Native);
