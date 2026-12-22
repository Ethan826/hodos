import type { Segment } from "./segment.ts"
import { textOf } from "./segment.ts"
import type { Anchor, DirectoryEndpoint, Endpoint, Target } from "./target.ts"

/** The key that a path's data sits behind, private as in `Segment`. */
const contents: unique symbol = Symbol("hodos/Path")

/** What a path is made of. */
interface Parts<T extends Target, A extends Anchor, E extends Endpoint<T>> {
  readonly target: T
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
    target: targetOf(base),
    anchor: anchorOf(base),
    endpoint: endpointOf(child),
    segments: segmentsOf(base).concat(segmentsOf(child)),
  })

/**
 * Whether two paths of one target have the same anchor, the same endpoint
 * and the same names in the same order.
 */
export const equals = <T extends Target>(
  left: AnyPath<T>,
  right: AnyPath<NoInfer<T>>,
): boolean =>
  anchorOf(left) === anchorOf(right) &&
  endpointOf(left) === endpointOf(right) &&
  sameTexts(textsOf(left), textsOf(right))

/** The target whose rules a path follows. */
export const targetOf = <T extends Target>(path: AnyPath<T>): T =>
  path[contents].target

/** Where a path starts. */
export const anchorOf = <T extends Target, A extends Anchor>(
  path: Path<T, A, Endpoint<T>>,
): A => path[contents].anchor

/** Whether a path ends at a directory or a file, in its target's terms. */
export const endpointOf = <T extends Target, E extends Endpoint<T>>(
  path: Path<T, Anchor, E>,
): E => path[contents].endpoint

/** The names along a path, in order. */
export const segmentsOf = <T extends Target>(
  path: AnyPath<T>,
): ReadonlyArray<Segment<T>> => path[contents].segments

const textsOf = <T extends Target>(path: AnyPath<T>): ReadonlyArray<string> =>
  segmentsOf(path).map(textOf)

const sameTexts = (
  left: ReadonlyArray<string>,
  right: ReadonlyArray<string>,
): boolean => {
  const matchesRight = (text: string, index: number) => text === right[index]
  return left.length === right.length && left.every(matchesRight)
}

/**
 * Copies a list without its holes. A sparse array passes the type checker,
 * and `filter` visits only the elements that exist.
 */
const withoutHoles = <Item>(items: ReadonlyArray<Item>): ReadonlyArray<Item> =>
  items.filter(isPresent)

const isPresent = (): boolean => true
