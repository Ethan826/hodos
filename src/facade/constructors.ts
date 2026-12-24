import type { Path } from "../domain/path.ts";
import type { Segment } from "../domain/segment.ts";
import type {
  DirectoryEndpoint,
  FileEndpoint,
  Target,
} from "../domain/target.ts";
import type {
  InvalidSegment,
  InvalidText,
  InvalidUploadSegment,
} from "../format/public-failure.ts";
import type { SafeResult } from "./safe-result.ts";

/** Constructors for an untrusted filename. */
interface UploadConstructors<T extends Target> {
  /** Checks an upload name, throwing on refusal. */
  readonly uploadSegment: (text: string) => Segment<T>;
  /** Checks an upload name, returning the original name or its first fault. */
  readonly safeUploadSegment: (
    text: string,
  ) => SafeResult<Segment<T>, InvalidUploadSegment>;
}

/**
 * Constructors of admitted names and paths of a single target.
 * Each throwing constructor accepts the same texts as its safe form and
 * retains the same admitted type. On refusal it throws a plain Error whose
 * `cause` is the failure returned by its safe form and whose message lists
 * only the failure codes.
 *
 * `safeDirectoryFrom` checks texts in order as `safeSegment` does.
 * Its first failure has code `InvalidName`, a zero-based name position
 * and the reason. An empty list makes `empty`.
 */
export interface Constructors<T extends Target> extends UploadConstructors<T> {
  /** Makes a name according to `safeSegment`, throwing on refusal. */
  readonly segment: (text: string) => Segment<T>;
  /**
   * Checks a name and returns its value or the reason it was refused.
   * A valid name gives no protection against symbolic links, file systems
   * that ignore letter case or Unicode form, or repeated URL decoding.
   */
  readonly safeSegment: (
    text: string,
  ) => SafeResult<Segment<T>, InvalidSegment<T>>;
  /** The relative directory with no names. Appending it changes nothing. */
  readonly empty: Path<T, "rel", DirectoryEndpoint<T>>;
  /** The relative directory reached through the names, in order. */
  readonly directory: (
    names: ReadonlyArray<Segment<T>>,
  ) => Path<T, "rel", DirectoryEndpoint<T>>;
  /** Makes a relative directory as `safeDirectoryFrom`, throwing on fault. */
  readonly directoryFrom: (
    texts: ReadonlyArray<string>,
  ) => Path<T, "rel", DirectoryEndpoint<T>>;
  /** Makes a relative directory from texts or returns the first failure. */
  readonly safeDirectoryFrom: (
    texts: ReadonlyArray<string>,
  ) => SafeResult<Path<T, "rel", DirectoryEndpoint<T>>, InvalidText<T>>;
  /** The relative file with one name. Append it to a directory. */
  readonly file: (name: Segment<T>) => Path<T, "rel", FileEndpoint<T>>;
}

/** Constructors of a target with a single root. */
export interface RootedConstructors<
  T extends Exclude<Target, "win32">,
> extends Constructors<T> {
  /** The absolute directory with no names. */
  readonly root: Path<T, "abs", DirectoryEndpoint<T>>;
}
