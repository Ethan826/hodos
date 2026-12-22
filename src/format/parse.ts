import type { InvalidPath } from "../domain/invalid-path.ts"
import {
  invalidName,
  wrongAnchor,
  wrongEndpoint,
} from "../domain/invalid-path.ts"
import type { Path } from "../domain/path.ts"
import { makePath } from "../domain/path.ts"
import type { Result } from "../domain/result.ts"
import { filterOrFail, flatMap, map, mapError } from "../domain/result.ts"
import type { Names } from "../domain/segment-rules.ts"
import type { Segment } from "../domain/segment.ts"
import { admitAll } from "../domain/segments.ts"
import type { Anchor, Endpoint, NativeTarget } from "../domain/target.ts"
import type { Spelling } from "./render.ts"

/** A text divided into its root and everything after it. */
export interface Located {
  readonly anchor: Anchor
  /** The root as a path holds it. A relative path has no words here. */
  readonly root: ReadonlyArray<string>
  readonly rest: string
}

/** What a reader needs to know about a target. */
export interface Grammar<T extends NativeTarget> {
  readonly spelling: Spelling
  readonly names: Names<T>
  /** Finds the root of a text, or refuses a root the target does not allow. */
  readonly locate: (text: string) => Result<Located, InvalidPath<T>>
}

/** Reads a text as the kind of path that the caller expects. */
export type Reader<T extends NativeTarget> = <
  A extends Anchor,
  E extends Endpoint<T>,
>(
  anchor: A,
  endpoint: E,
  text: string,
) => Result<Path<T, A, E>, InvalidPath<T>>

/** A root with the names that follow it. */
interface Admitted<T extends NativeTarget> {
  readonly root: ReadonlyArray<string>
  readonly segments: ReadonlyArray<Segment<T>>
}

/** Counts from the end of a list. */
const last = -1

/** Makes the strict reader of a target. It reads what `render` writes. */
export const parseWith =
  <T extends NativeTarget>(grammar: Grammar<T>): Reader<T> =>
  (anchor, endpoint, text) => {
    const { target } = grammar.names
    const startsRight = (located: Located) => located.anchor === anchor
    const wrongStart = (): InvalidPath<T> => wrongAnchor(anchor)
    const endsRight = () =>
      endpointIn(grammar.spelling, text) === endpoint
    const wrongEnd = () => wrongEndpoint<T>(endpoint)
    const makeFrom = ({ root, segments }: Admitted<T>) =>
      makePath({ target, root, anchor, endpoint, segments })
    const started = filterOrFail(startsRight, wrongStart)(grammar.locate(text))
    const expected = filterOrFail<Located, InvalidPath<T>>(
      endsRight,
      wrongEnd,
    )(started)
    return map(makeFrom)(flatMap(admitNames(grammar, text))(expected))
  }

/** Checks the names after a root. */
const admitNames =
  <T extends NativeTarget>({ spelling, names }: Grammar<T>, text: string) =>
  ({ root, rest }: Located): Result<Admitted<T>, InvalidPath<T>> => {
    const withRoot = (segments: ReadonlyArray<Segment<T>>) =>
      ({ root, segments })
    const admitted = admitAll(names)(textsIn(spelling, text, rest))
    return map(withRoot)(mapError(invalidName<T>)(admitted))
  }

/** What a text says that its path ends at. */
const endpointIn = (
  { separator }: Spelling,
  text: string,
): Endpoint<NativeTarget> => (text.endsWith(separator) ? "dir" : "file")

/**
 * The texts of the names, which stand in `rest`, the part of a text after
 * its root. The separator that ends a directory leaves one empty word behind
 * it, which is not a name.
 */
const textsIn = (
  { separator, emptyDirectory }: Spelling,
  text: string,
  rest: string,
): ReadonlyArray<string> => {
  const words = rest.split(separator)
  const inDirectory = words.slice(0, last)
  const inShape = text.endsWith(separator) ? inDirectory : words
  return text === emptyDirectory ? [] : inShape
}
