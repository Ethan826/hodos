import type { InvalidText as DirectoryFault } from "../domain/invalid-text.ts";
import type { Result } from "../domain/result.ts";
import { mapError } from "../domain/result.ts";
import { pipe } from "../domain/flow.ts";
import type { Target } from "../domain/target.ts";
import type { NotAList } from "../domain/list.ts";
import type { InvalidList } from "../format/invalid-path.ts";
import { invalidList } from "../format/invalid-path.ts";

/** The failures of the adapters whose failures have a `_tag`. */
export type { InvalidExtension } from "../domain/extension.ts";
export type { InvalidSegment } from "../domain/invalid-segment.ts";
export type { InvalidList as InvalidText } from "../format/invalid-path.ts";
export type { InvalidShare } from "../domain/start.ts";
export type {
  InvalidPath,
  RootFault as UnwritablePath,
} from "../format/invalid-path.ts";

/** A refused name with its zero-based position and reason. */
export type { InvalidText as RefusedText } from "../domain/invalid-text.ts";
/** Why an untrusted name was refused. */
export type { InvalidUploadSegment } from "../features/invalid-upload.ts";
/** Path failures that every target can report. */
export type { CommonPathFault } from "../format/invalid-path.ts";

/** Gives directory construction the same tagged name fault as parsing. */
export const tagDirectoryFailure =
  <T extends Target>() =>
  <Value>(
    result: Result<Value, DirectoryFault<T> | NotAList>,
  ): Result<Value, InvalidList<T>> =>
    pipe(result, mapError(invalidList<T>));
