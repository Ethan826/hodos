export type { Constructors } from "../domain/constructors.ts"
export { posix, url } from "../domain/constructors.ts"
export type { DotName, InvalidSegment } from "../domain/invalid-segment.ts"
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
  Target,
} from "../domain/target.ts"
export { append } from "../features/append.ts"
