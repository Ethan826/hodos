/**
 * What every entry for paths exports unchanged, because none of it has a safe
 * form.
 */
export type { AnyPath, Path } from "../domain/path.ts";
export {
  anchorOf,
  endpointOf,
  equals,
  segmentsOf,
  targetOf,
  textOf,
} from "./shared-checked.ts";
export type { Extension } from "../domain/extension.ts";
export type { Segment } from "../domain/segment.ts";
export { append } from "./append.ts";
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
