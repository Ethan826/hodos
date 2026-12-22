import { withoutHoles } from "./holes.ts"
import type { Segment } from "./segment.ts"
import { textOf } from "./segment.ts"
import type { Start } from "./start.ts"
import { startAnchor, startTarget, startWords } from "./start.ts"
import type { Anchor, DirectoryEndpoint, Endpoint, Target } from "./target.ts"

/** What a path is made of. */
interface Parts<T extends Target, A extends Anchor, E extends Endpoint<T>> {
  readonly start: Start<T, A>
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

/** The key that a path's data sits behind, private as in `Segment`. */
const contents: unique symbol = Symbol("hodos/Path")

/** Makes a path from its parts, keeping its own copy of the names. */
export const makePath = <
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
>(
  parts: Parts<T, A, E>,
): Path<T, A, E> => {
  const segments = Object.freeze(withoutHoles(parts.segments))
  return Object.freeze({ [contents]: Object.freeze({ ...parts, segments }) })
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
    start: startOf(base),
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
  anchorOf(left) === anchorOf(right) &&
  sameTexts(rootOf(left), rootOf(right)) &&
  endpointOf(left) === endpointOf(right) &&
  sameTexts(textsOf(left), textsOf(right))

/** The target whose rules a path follows. */
export const targetOf = <T extends Target>({
  [contents]: { start },
}: AnyPath<T>): T => startTarget(start)

/** Where a path starts. */
export const anchorOf = <T extends Target, A extends Anchor>({
  [contents]: { start },
}: Path<T, A, Endpoint<T>>): A => startAnchor(start)

/** The sealed starting location, for internal construction. */
export const startOf = <T extends Target, A extends Anchor>({
  [contents]: { start },
}: Path<T, A, Endpoint<T>>): Start<T, A> => start

/** The root words as stored, independently of rendering. */
export const rootOf = <T extends Target>(
  path: AnyPath<T>,
): ReadonlyArray<string> => startWords(startOf(path))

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
