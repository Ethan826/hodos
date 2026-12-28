import type { TaggedUnion } from "./tagged.ts";

/**
 * A constructor that takes an array reports this failure for any other input.
 * An operation that also accepts a `Set` or a generator reports it for a
 * non-iterable or for text, including `new String("ab")`. Both report it for
 * an array with a hole, such as `new Array(3)`.
 */
export type NotAList = TaggedUnion<{ NotAList: object }>;

/** Reports that an input cannot supply the requested list. */
export const notAList = (): NotAList => ({ _tag: "NotAList" });

/** Whether an input is an array. Callers check for holes separately. */
export const isList = (input: unknown): input is ReadonlyArray<unknown> =>
  Array.isArray(input);

/**
 * The items of a list, by index. A place with no item gives `undefined`. The
 * spread `[...list]` would call the list's iterator, which a program can
 * replace with something that is not a function.
 */
export const itemsOf = (
  list: ReadonlyArray<unknown>,
): ReadonlyArray<unknown> => {
  const itemAt = (_: unknown, index: number) => list[index];
  return Array.from({ length: list.length }, itemAt);
};

/** A list that has at least one item. */
export type NonEmpty<Item> = readonly [Item, ...ReadonlyArray<Item>];

/** Whether a list has an item. */
export const isNonEmpty = (list: ReadonlyArray<unknown>): boolean =>
  list.length > 0;

/** Whether a list has exactly one item. */
export const isSingleton = (list: ReadonlyArray<unknown>): boolean =>
  list.length === 1;

/** How many items a pair has. */
const pairLength = 2;

/** Whether a list has exactly two items. */
export const isPair = (
  list: ReadonlyArray<unknown>,
): list is readonly [unknown, unknown] => list.length === pairLength;

/** Whether two lists have as many items as each other. */
export const haveSameLength = (
  left: ReadonlyArray<unknown>,
  right: ReadonlyArray<unknown>,
): boolean => left.length === right.length;

/** How many items a list has, as Effect's `Array.length` says it. */
export const length = (list: ReadonlyArray<unknown>): number => list.length;
