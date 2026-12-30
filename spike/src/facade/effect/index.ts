export * from "../index-shared.ts";
export type { RelativeDirectory } from "../../domain/path-instances.ts";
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
/**
 * `PathFromString` requires `Paths` to decode and encode.
 * `SegmentFromString` needs no service and applies Windows name rules on
 * both systems.
 */
export * as native from "./native-schemas.ts";
export type {
  CommonPathFault,
  InvalidExtension,
  InvalidPath,
  InvalidSegment,
  InvalidShare,
  InvalidText,
  InvalidUploadSegment,
  RefusedText,
  UnwritablePath,
} from "../tagged-failures.ts";
