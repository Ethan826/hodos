import type { InvalidSegment } from "./invalid-segment.ts";
import type { NotAList } from "./list.ts";
import type { Target } from "./target.ts";

/** Which text in a list is not a valid name, and why. */
export interface InvalidText<T extends Target> {
  /** The index of the text in the list, counted from 0. */
  readonly position: number;
  readonly reason: InvalidSegment<T>;
}

/** Whether the failure identifies a particular text in the list. */
export const isRefusedText = <T extends Target>(
  fault: InvalidText<T> | NotAList,
): fault is InvalidText<T> => "position" in fault;

/** Adds to a reason the position of the text that it is about. */
export const invalidTextAt =
  <T extends Target>(position: number) =>
  (reason: InvalidSegment<T>): InvalidText<T> => ({ position, reason });
