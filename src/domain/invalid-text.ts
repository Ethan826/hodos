import type { InvalidSegment } from "./invalid-segment.ts"
import type { Target } from "./target.ts"

/** Which text in a list is not a valid name, and why. */
export interface InvalidText<T extends Target> {
  /** The index of the text in the list, counted from 0. */
  readonly position: number
  readonly reason: InvalidSegment<T>
}

/** Adds to a reason the position of the text that it is about. */
export const invalidTextAt =
  (position: number) =>
  <T extends Target>(reason: InvalidSegment<T>): InvalidText<T> => ({
    position,
    reason,
  })
