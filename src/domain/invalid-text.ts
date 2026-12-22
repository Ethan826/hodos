import type { InvalidSegment } from "./invalid-segment.ts"

/** Which text in a list is not a valid name, and why. */
export interface InvalidText {
  /** The index of the text in the list, counted from 0. */
  readonly position: number
  readonly reason: InvalidSegment
}

/** Adds to a reason the position of the text that it is about. */
export const invalidTextAt =
  (position: number) =>
  (reason: InvalidSegment): InvalidText => ({ position, reason })
