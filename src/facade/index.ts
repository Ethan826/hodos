export type { Constructors, RootedConstructors } from "./constructors.ts";
export * from "./index-shared.ts";
export type { NativePaths } from "./native-paths.ts";
export { posixPaths, win32Paths } from "./native-paths.ts";
export type {
  CommonPathFailure as CommonPathFault,
  InvalidExtension,
  InvalidPath,
  InvalidSegment,
  InvalidShare,
  InvalidText,
  InvalidUploadSegment,
  RefusedText,
  UnwritablePath,
} from "../format/coded-failure.ts";
export type { SafeReader, SafeResult } from "./safe-result.ts";
export type { ThrowingReader } from "./throwing.ts";

/** Makes, writes and reads POSIX paths, such as `/srv/data/`. */
export * as posix from "./posix.ts";
/** Makes the path part of HTTP and HTTPS URLs, from decoded names. */
export * as url from "./url.ts";
/** Makes, writes and reads fully qualified or relative Windows paths. */
export * as win32 from "./win32.ts";
