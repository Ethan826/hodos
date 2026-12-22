import { flow } from "./flow.ts"
import type { InvalidSegment } from "./invalid-segment.ts"
import type { InvalidText } from "./invalid-text.ts"
import type { Path } from "./path.ts"
import { makePath } from "./path.ts"
import type { Result } from "./result.ts"
import { map } from "./result.ts"
import type { Segment } from "./segment.ts"
import { admit } from "./segment.ts"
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
   * reached through them, in order. It fails at the first invalid text. An
   * empty list makes `empty`.
   */
  readonly directoryFrom: (
    texts: ReadonlyArray<string>,
  ) => Result<Path<T, "rel", DirectoryEndpoint<T>>, InvalidText>
  /** The relative file with one name. Append it to a directory. */
  readonly file: (name: Segment<T>) => Path<T, "rel", FileEndpoint<T>>
}

/** How a target spells the two ends of a path. */
interface Endpoints<T extends Target> {
  readonly directory: DirectoryEndpoint<T>
  readonly file: FileEndpoint<T>
}

/** Makes the frozen constructors of one target. */
const constructorsFor = <T extends Target>(
  target: T,
  endpoints: Endpoints<T>,
): Constructors<T> => {
  const directory = { target, endpoint: endpoints.directory }
  const file = { target, endpoint: endpoints.file }
  const directoryThrough = (segments: ReadonlyArray<Segment<T>>) =>
    makePath({ ...directory, anchor: "rel", segments })
  return Object.freeze<Constructors<T>>({
    segment: admit(target),
    empty: makePath({ ...directory, anchor: "rel", segments: [] }),
    root: makePath({ ...directory, anchor: "abs", segments: [] }),
    directory: directoryThrough,
    directoryFrom: flow(admitAll(target), map(directoryThrough)),
    file: (name) => makePath({ ...file, anchor: "rel", segments: [name] }),
  })
}

/** Makes POSIX paths, such as `/srv/data/`. */
export const posix = /* @__PURE__ */ constructorsFor("posix", {
  directory: "dir",
  file: "file",
})

/** Makes the path part of HTTP and HTTPS URLs, from decoded names. */
export const url = /* @__PURE__ */ constructorsFor("url", {
  directory: "trailingSlash",
  file: "noTrailingSlash",
})
