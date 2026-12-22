export type {
  Constructors,
  RootedConstructors,
} from "../domain/constructors.ts"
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
export type { DriveLetter, InvalidShare } from "../domain/win32-roots.ts"
export { append } from "../features/append.ts"

/** Makes, writes and reads POSIX paths, such as `/srv/data/`. */
export * as posix from "./posix.ts"
/** Makes, writes and reads Windows paths, such as `C:\srv\data\`. */
export * as win32 from "./win32.ts"
/** Makes the path part of HTTP and HTTPS URLs, from decoded names. */
export * as url from "./url.ts"
