import { flow } from "../domain/flow.ts";
import {
  directory,
  directoryFrom,
  empty,
  file,
  rootOf,
  segment,
} from "../domain/native.ts";
import type { AnyPath, Path } from "../domain/path.ts";
import { withExtension } from "../domain/segment.ts";
import type { NativeRoot } from "../domain/start.ts";
import type { Anchor, Endpoint } from "../domain/target.ts";
import { nativeFormat } from "../format/native.ts";
import { respell as respellPosix } from "../format/posix-lenient.ts";
import { locate as locatePosix } from "../format/posix-parse.ts";
import { spelling as posixSpelling } from "../format/posix-syntax.ts";
import type { UnwritablePath } from "../format/public-failure.ts";
import {
  rootFailure,
  nativePath,
  nativeText,
  windowsSegment,
} from "../format/public-failure.ts";
import { respell as respellWindows } from "../format/win32-lenient.ts";
import { locate as locateWindows } from "../format/win32-parse.ts";
import { spelling as windowsSpelling } from "../format/win32-syntax.ts";
import type { Constructors } from "./constructors.ts";
import { extension, safeExtension } from "./extensions.ts";
import type { SafeReader, SafeResult } from "./safe-result.ts";
import { safeReader, toSafe } from "./safe-result.ts";
import { safeUploadFor } from "./safe-upload-segment.ts";
import type { ThrowingReader } from "./throwing.ts";
import { dataOrThrow, throwingReader } from "./throwing.ts";

/**
 * Take a `NativePaths` to build paths whose names work on POSIX and Windows.
 * Choose `posixPaths` or `win32Paths` in your program's setup and supply it
 * to the program. Both are pure and give the same answers on every machine
 * where they run. Each uses its own path spelling and the Windows name rules.
 */
export interface NativePaths extends Constructors<"native"> {
  /** Reads canonical text for the given anchor and end. Throws on refusal. */
  readonly parse: ThrowingReader<"native">;
  /** Returns the path or its first root, anchor, endpoint or name failure. */
  readonly safeParse: SafeReader<"native">;
  /** Reads with the supplied system's extra spellings, throwing on refusal. */
  readonly parseLenient: ThrowingReader<"native">;
  /** Accepts the supplied system's extra spellings before strict checks. */
  readonly safeParseLenient: SafeReader<"native">;
  /**
   * Writes canonical text. Writing can fail if a path starts at a root of
   * the other system. That's why `NativePaths` only offers `safeRender`,
   * which returns `InvalidRoot` in that case.
   */
  readonly safeRender: (
    path: AnyPath<"native">,
  ) => SafeResult<string, UnwritablePath>;
  /** Returns the frozen root description with the path's anchor in its type. */
  readonly rootOf: <A extends Anchor>(
    path: Path<"native", A, Endpoint<"native">>,
  ) => NativeRoot<A>;
}

const safeSegment = /* @__PURE__ */ flow(
  segment,
  /* @__PURE__ */ toSafe(windowsSegment),
);
const safeDirectoryFrom = /* @__PURE__ */ flow(
  directoryFrom,
  /* @__PURE__ */ toSafe(nativeText),
);
const safeUploadSegment = /* @__PURE__ */ safeUploadFor("native");

/** The constructors shared by both services. */
const constructors: Constructors<"native"> = {
  segment: /* @__PURE__ */ flow(safeSegment, dataOrThrow),
  safeSegment,
  directoryFrom: /* @__PURE__ */ flow(safeDirectoryFrom, dataOrThrow),
  safeDirectoryFrom,
  uploadSegment: /* @__PURE__ */ flow(safeUploadSegment, dataOrThrow),
  safeUploadSegment,
  directory,
  empty,
  file,
  extension,
  safeExtension,
  withExtension,
};

/** Presents one format with safe and throwing readers and a safe writer. */
const service = (format: ReturnType<typeof nativeFormat>): NativePaths => {
  const safeParse = safeReader<"native">(format.parse, nativePath);
  const safeParseLenient = safeReader<"native">(
    format.parseLenient,
    nativePath,
  );
  return {
    ...constructors,
    safeParse,
    safeParseLenient,
    parse: throwingReader(safeParse),
    parseLenient: throwingReader(safeParseLenient),
    safeRender: flow(format.render, toSafe(rootFailure)),
    rootOf,
  };
};

/**
 * Reads and writes slash roots and relative paths with slash separators.
 * Lenient reading joins repeated separators after a name or dot, drops one
 * leading `./` before more text, and adds a missing directory separator.
 */
export const posixPaths: NativePaths = /* @__PURE__ */ service(
  /* @__PURE__ */ nativeFormat(
    "posix",
    posixSpelling,
    locatePosix,
    respellPosix,
  ),
);

/**
 * Reads and writes drive roots, share roots and relative paths with
 * backslash separators. Lenient reading also accepts slash separators,
 * lower-case drive letters in fully qualified roots, repeated separators
 * after a name or dot, one leading `.\` before nonempty text without a
 * drive prefix, and a missing directory separator.
 */
export const win32Paths: NativePaths = /* @__PURE__ */ service(
  /* @__PURE__ */ nativeFormat(
    "win32",
    windowsSpelling,
    locateWindows,
    respellWindows,
  ),
);
