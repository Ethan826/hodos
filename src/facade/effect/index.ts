export * from "../index-shared.ts";
export type { PathFromString, SegmentFromString } from "./schema.ts";

/** POSIX paths, with failures in Effect's `Result` and schemas. */
export * as posix from "./posix.ts";
/** URL pathnames, with failures in Effect's `Result` and schemas. */
export * as url from "./url.ts";
/** Windows paths, with failures in Effect's `Result` and schemas. */
export * as win32 from "./win32.ts";

export type { NativePaths } from "./native.ts";
export { posixPaths, win32Paths } from "./native.ts";
export { Paths } from "./paths.ts";
export type {
  InvalidExtension,
  InvalidPath,
  InvalidSegment,
  InvalidShare,
  InvalidText,
  InvalidUploadSegment,
  UnwritablePath,
} from "../tagged-failures.ts";
