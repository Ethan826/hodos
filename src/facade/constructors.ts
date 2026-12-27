import type { Path } from "../domain/path.ts";
import type { Extension } from "../domain/extension.ts";
import type { Segment } from "../domain/segment.ts";
import type {
  DirectoryEndpoint,
  FileEndpoint,
  Target,
} from "../domain/target.ts";
import type {
  InvalidExtension,
  InvalidSegment,
  InvalidText,
  InvalidUploadSegment,
} from "../format/coded-failure.ts";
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

/** Checks extensions and adds them to names of one target. */
interface ExtensionConstructors<T extends Target> {
  /**
   * Accepts one or more ASCII letters and digits, preserving case.
   * Throws a plain `Error` whose cause has code `EmptyExtension` for
   * empty input, or `ForbiddenCharacter` with the zero-based index of
   * the first refused character in UTF-16 units.
   * An input that is not text gives `NotText`.
   */
  readonly extension: (text: string) => Extension;
  /**
   * Accepts one or more ASCII letters and digits, preserving case.
   * Returns a failure with code `EmptyExtension` for empty input, or
   * `ForbiddenCharacter` with the zero-based index of the first refused
   * character in UTF-16 units.
   * An input that is not text gives `NotText`.
   */
  readonly safeExtension: (
    text: string,
  ) => SafeResult<Extension, InvalidExtension>;
  /**
   * Adds a dot and the extension to a checked name. The suffix adds no
   * character the target forbids and ends in a letter or digit, so it
   * leaves no trailing dot or space.
   * The result can exceed the 255-byte limit of `uploadSegment`.
   */
  readonly withExtension: (
    extension: Extension,
  ) => (name: Segment<T>) => Segment<T>;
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
 * and the reason. An empty list makes `empty`. An input that is not a list
 * gives `NotAList`, and so does a list with a hole, such as `new Array(3)`.
 *
 * `directory`, `file` and `withExtension` have no safe form, because the
 * compiler can catch wrong argument types. It still accepts a sparse array
 * from `new Array(3)` and a copy made by `structuredClone`. At run time these
 * constructors throw a plain Error whose cause has the code `NotAList`,
 * `NotAName` or `NotAnExtension` for a wrong argument.
 */
export interface Constructors<T extends Target>
  extends UploadConstructors<T>, ExtensionConstructors<T> {
  /** Makes a name according to `safeSegment`, throwing on refusal. */
  readonly segment: (text: string) => Segment<T>;
  /**
   * Checks a name and returns its value or the reason it was refused.
   * An input that is not text gives `NotText`.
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
  T extends "posix" | "url",
> extends Constructors<T> {
  /** The absolute directory with no names. */
  readonly root: Path<T, "abs", DirectoryEndpoint<T>>;
}
