import type * as upload from "../features/invalid-upload-segment.ts";
import type { InvalidText as DirectoryFault } from "../domain/invalid-text.ts";
import type { Result } from "../domain/result.ts";
import { mapError } from "../domain/result.ts";
import { pipe } from "../domain/flow.ts";
import type { Target } from "../domain/target.ts";
import type { InvalidName } from "../format/invalid-path.ts";
import { invalidName } from "../format/invalid-path.ts";

/** The failures of the adapters whose failures have a `_tag`. */
export type { InvalidExtension } from "../domain/extension.ts";
export type { InvalidSegment } from "../domain/invalid-segment.ts";
export type { InvalidName as InvalidText } from "../format/invalid-path.ts";
export type { InvalidShare } from "../domain/start.ts";
export type {
  InvalidPath,
  RootFault as UnwritablePath,
} from "../format/invalid-path.ts";

/** Why an untrusted name was refused. */
export type InvalidUploadSegment = upload.InvalidUploadSegment;

/** Gives directory construction the same tagged name fault as parsing. */
export const tagDirectoryFailure =
  <T extends Target>() =>
  <Value>(
    result: Result<Value, DirectoryFault<T>>,
  ): Result<Value, InvalidName<T>> =>
    pipe(result, mapError(invalidName<T>));
