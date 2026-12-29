import { haveSameLength, isList, itemsOf } from "./list.ts";

/**
 * Whether two values are the same. The name is Effect's. These take any
 * value, because a program without types can pass anything, and they never
 * throw.
 */
export type Equivalence = (self: unknown, that: unknown) => boolean;

/** Compares with `===`, so `0` and `-0` are the same and `NaN` is not. */
export const strictEqual: Equivalence = (self, that) => self === that;

/** Accepts two values that either comparison finds the same. */
export const either =
  (first: Equivalence, second: Equivalence): Equivalence =>
  (self, that) =>
    first(self, that) || second(self, that);

/** Compares two lists item by item. Anything but two lists is not the same. */
export const listOf =
  (item: Equivalence): Equivalence =>
  (self, that) => {
    if (!isList(self) || !isList(that)) return false;
    const others = itemsOf(that);
    const isSameItem = (value: unknown, index: number) =>
      item(value, others[index]);
    return haveSameLength(self, that) && itemsOf(self).every(isSameItem);
  };
