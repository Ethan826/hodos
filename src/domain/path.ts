import { withoutHoles } from "./holes.ts"
import type { Segment } from "./segment.ts"
import { textOf } from "./segment.ts"
import type { Anchor, DirectoryEndpoint, Endpoint, Target } from "./target.ts"

/** The key that a path's data sits behind, private as in `Segment`. */
const contents: unique symbol = Symbol("hodos/Path")

/** A list of words, in order. */
type Words = ReadonlyArray<string>

/** What a path is made of. */
interface Parts<T extends Target, A extends Anchor, E extends Endpoint<T>> {
  readonly target: T
  /**
   * The words before the names, as separators divide them. A relative path
   * has none, `/` has one empty word, and `C:\` has the word `C:`.
   */
  readonly root: Words
  readonly anchor: A
  readonly endpoint: E
  readonly segments: ReadonlyArray<Segment<T>>
}

/**
 * An immutable path: where it starts, the names along it, and whether it
 * ends at a directory or a file.
 */
export interface Path<
  in out T extends Target,
  out A extends Anchor,
  out E extends Endpoint<T>,
> {
  readonly [contents]: Parts<T, A, E>
}

/** Any path of one target. */
export type AnyPath<T extends Target> = Path<T, Anchor, Endpoint<T>>

/** Makes a path from its parts, keeping its own copy of the names. */
export const makePath = <
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
>(
  parts: Parts<T, A, E>,
): Path<T, A, E> => {
  const root = Object.freeze(withoutHoles(parts.root))
  const segments = Object.freeze(withoutHoles(parts.segments))
  const copy = Object.freeze({ ...parts, root, segments })
  return Object.freeze({ [contents]: copy })
}

/**
 * Joins a relative path to a directory. The result starts where the base
 * starts and ends as the child ends. This is the composition of the
 * category in the path core evidence plan, so it is associative.
 */
export const compose = <
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
>(
  base: Path<T, A, DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
): Path<T, A, E> =>
  makePath({
    target: targetOf(base),
    root: rootOf(base),
    anchor: anchorOf(base),
    endpoint: endpointOf(child),
    segments: segmentsOf(base).concat(segmentsOf(child)),
  })

/**
 * Whether two paths of one target have the same root, the same endpoint
 * and the same names in the same order.
 */
export const equals = <T extends Target>(
  left: AnyPath<T>,
  right: AnyPath<NoInfer<T>>,
): boolean =>
  sameTexts(rootOf(left), rootOf(right)) &&
  endpointOf(left) === endpointOf(right) &&
  sameTexts(textsOf(left), textsOf(right))

/** The target whose rules a path follows. */
export const targetOf = <T extends Target>({
  [contents]: { target },
}: AnyPath<T>): T => target

/** The words before the names. The renderers join them to the names. */
export const rootOf = <T extends Target>({
  [contents]: { root },
}: AnyPath<T>): Words => root

/** Where a path starts. */
export const anchorOf = <T extends Target, A extends Anchor>({
  [contents]: { anchor },
}: Path<T, A, Endpoint<T>>): A => anchor

/** Whether a path ends at a directory or a file, in its target's terms. */
export const endpointOf = <T extends Target, E extends Endpoint<T>>({
  [contents]: { endpoint },
}: Path<T, Anchor, E>): E => endpoint

/** The names along a path, in order. */
export const segmentsOf = <T extends Target>({
  [contents]: { segments },
}: AnyPath<T>): ReadonlyArray<Segment<T>> => segments

/** The texts of the names along a path, in order. */
const textsOf = <T extends Target>(path: AnyPath<T>): ReadonlyArray<string> =>
  segmentsOf(path).map(textOf)

/** Whether two lists hold the same texts in the same order. */
const sameTexts = (
  left: ReadonlyArray<string>,
  right: ReadonlyArray<string>,
): boolean => {
  const matchesRight = (text: string, index: number) => text === right[index]
  return left.length === right.length && left.every(matchesRight)
}
