export * from "../index-shared.ts";
export type { RelativeDirectory } from "../../domain/path-instances.ts";
/** Paths for the system that the environment supplies. */
export * as native from "./native.ts";
export type { PathsService } from "./paths-service.ts";
export { PosixPathsProvider, Win32PathsProvider } from "./paths-service.ts";
/** POSIX path constructors and readers using fp-ts's `Either`. */
export * as posix from "./posix.ts";
/** URL pathname constructors and readers using fp-ts's `Either`. */
export * as url from "./url.ts";
/** Windows path constructors and readers using fp-ts's `Either`. */
export * as win32 from "./win32.ts";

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
