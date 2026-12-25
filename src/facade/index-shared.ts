/** What every entry exports unchanged, because it cannot fail. */
export type { AnyPath, Path } from "../domain/path.ts";
export {
  anchorOf,
  endpointOf,
  equals,
  segmentsOf,
  targetOf,
} from "../domain/path.ts";
export type { Extension } from "../domain/extension.ts";
export type { Segment } from "../domain/segment.ts";
export { textOf } from "../domain/segment.ts";
export { append } from "../features/append.ts";
export type { DriveLetter } from "../domain/drive-letter.ts";
export type { DotName } from "../domain/invalid-segment.ts";
export type {
  AbsoluteRoot,
  NativeRoot,
  NoRoot,
  WindowsRoot,
} from "../domain/start.ts";
export type {
  Anchor,
  DirectoryEndpoint,
  Endpoint,
  FileEndpoint,
  NativeTarget,
  Target,
} from "../domain/target.ts";
