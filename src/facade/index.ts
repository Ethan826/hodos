export type { Constructors, RootedConstructors } from "./constructors.ts";
export type { DriveLetter } from "../domain/drive-letter.ts";
export type {
  AbsoluteRoot,
  NativeRoot,
  NoRoot,
  WindowsRoot,
} from "../domain/start.ts";
export type { Extension } from "../domain/extension.ts";
export type { NativePaths } from "./native-paths.ts";
export { posixPaths, win32Paths } from "./native-paths.ts";
export type { DotName } from "../domain/invalid-segment.ts";
export type {
  InvalidExtension,
  InvalidPath,
  InvalidSegment,
  InvalidShare,
  InvalidText,
  InvalidUploadSegment,
  UnwritablePath,
} from "../format/public-failure.ts";
export type { AnyPath, Path } from "../domain/path.ts";
export {
  anchorOf,
  endpointOf,
  equals,
  segmentsOf,
  targetOf,
} from "../domain/path.ts";
export type { SafeResult } from "./safe-result.ts";
export type { Segment } from "../domain/segment.ts";
export { textOf } from "../domain/segment.ts";
export type {
  Anchor,
  DirectoryEndpoint,
  Endpoint,
  FileEndpoint,
  NativeTarget,
  Target,
} from "../domain/target.ts";
export { append } from "../features/append.ts";

/** Makes, writes and reads POSIX paths, such as `/srv/data/`. */
export * as posix from "./posix.ts";
/** Makes the path part of HTTP and HTTPS URLs, from decoded names. */
export * as url from "./url.ts";
/** Makes, writes and reads fully qualified or relative Windows paths. */
export * as win32 from "./win32.ts";
