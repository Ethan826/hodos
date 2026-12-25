export type { NativePaths } from "./native.ts";
export { posixPaths, win32Paths } from "./native.ts";
export * from "../index-shared.ts";
/** POSIX path constructors and readers using neverthrow's `Result`. */
export * as posix from "./posix.ts";
/** URL pathname constructors and readers using neverthrow's `Result`. */
export * as url from "./url.ts";
/** Windows path constructors and readers using neverthrow's `Result`. */
export * as win32 from "./win32.ts";
export type {
  InvalidExtension,
  InvalidPath,
  InvalidSegment,
  InvalidShare,
  InvalidText,
  InvalidUploadSegment,
  UnwritablePath,
} from "../../format/public-failure.ts";
