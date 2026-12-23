export type {
  Constructors, RootedConstructors,
} from "../domain/constructors.ts"
export type {
  AbsoluteRoot, DriveLetter, InvalidShare, NoRoot, WindowsRoot,
} from "../domain/start.ts"
export type { DotName, InvalidSegment } from "../domain/invalid-segment.ts"
export type { InvalidPath } from "../domain/invalid-path.ts"
export type { InvalidText } from "../domain/invalid-text.ts"
export type { AnyPath, Path } from "../domain/path.ts"
export {
  anchorOf,
  endpointOf,
  equals,
  segmentsOf,
  targetOf,
} from "../domain/path.ts"
export type { Result } from "../domain/result.ts"
export type { Segment } from "../domain/segment.ts"
export { textOf } from "../domain/segment.ts"
export type {
  Anchor,
  DirectoryEndpoint,
  Endpoint,
  FileEndpoint,
  NativeTarget,
  Target,
} from "../domain/target.ts"
export { append } from "../features/append.ts"

/** Makes, writes and reads POSIX paths, such as `/srv/data/`. */
export * as posix from "./posix.ts"
/** Makes the path part of HTTP and HTTPS URLs, from decoded names. */
export * as url from "./url.ts"
/** Makes, writes and reads fully qualified or relative Windows paths. */
export * as win32 from "./win32.ts"
