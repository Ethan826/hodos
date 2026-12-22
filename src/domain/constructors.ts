import { flow } from "./flow.ts"
import type { InvalidSegment } from "./invalid-segment.ts"
import type { InvalidText } from "./invalid-text.ts"
import type { Path } from "./path.ts"
import { makePath } from "./path.ts"
import type { Result } from "./result.ts"
import { map } from "./result.ts"
import type { Segment } from "./segment.ts"
import { admitAll } from "./segments.ts"
import type { DirectoryEndpoint, FileEndpoint, Target } from "./target.ts"

/** The ways to make names and paths of one target. */
export interface Constructors<T extends Target> {
  /**
   * Checks a text and makes it a name. A valid name gives no protection
   * against symbolic links, file systems that ignore letter case or
   * Unicode form, or servers that decode a URL more than once.
   */
  readonly segment: (text: string) => Result<Segment<T>, InvalidSegment>
  /** The relative directory with no names. Appending it changes nothing. */
  readonly empty: Path<T, "rel", DirectoryEndpoint<T>>
  /** The absolute directory with no names. */
  readonly root: Path<T, "abs", DirectoryEndpoint<T>>
  /** The relative directory reached through the names, in order. */
  readonly directory: (
    names: ReadonlyArray<Segment<T>>,
  ) => Path<T, "rel", DirectoryEndpoint<T>>
  /**
   * Checks each text as `segment` does and makes the relative directory
   * reached through them, in order. It gives only the first failure. An
   * empty list makes `empty`.
   */
  readonly directoryFrom: (
    texts: ReadonlyArray<string>,
  ) => Result<Path<T, "rel", DirectoryEndpoint<T>>, InvalidText>
  /** The relative file with one name. Append it to a directory. */
  readonly file: (name: Segment<T>) => Path<T, "rel", FileEndpoint<T>>
}

/** A target with its own words for the two ends of a path. */
export interface Vocabulary<T extends Target> {
  readonly target: T
  readonly directory: DirectoryEndpoint<T>
  readonly file: FileEndpoint<T>
}

/** The name sequence of an empty directory or root, for either target. */
export const emptySegments: ReadonlyArray<never> = []

/** Makes the `directory` of a target. */
export const directoryIn =
  <T extends Target>({ target, directory }: Vocabulary<T>) =>
  (segments: ReadonlyArray<Segment<T>>): Path<T, "rel", DirectoryEndpoint<T>> =>
    makePath({ target, anchor: "rel", endpoint: directory, segments })

/** Makes the `root` of a target. */
export const rootIn = <T extends Target>({
  target,
  directory,
}: Vocabulary<T>): Path<T, "abs", DirectoryEndpoint<T>> =>
  makePath({
    target, anchor: "abs", endpoint: directory, segments: emptySegments,
  })

/** Makes the `directoryFrom` of a target. */
export const directoryFromIn = <T extends Target>(
  vocabulary: Vocabulary<T>,
  segment: Constructors<T>["segment"],
): Constructors<T>["directoryFrom"] =>
  flow(admitAll(segment), map(directoryIn(vocabulary)))

/** Makes the `file` of a target. */
export const fileIn =
  <T extends Target>({ target, file }: Vocabulary<T>) =>
  (name: Segment<T>): Path<T, "rel", FileEndpoint<T>> =>
    makePath({ target, anchor: "rel", endpoint: file, segments: [name] })
