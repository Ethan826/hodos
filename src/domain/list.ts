import type { TaggedUnion } from "./tagged.ts";

/**
 * The input is not a list. TypeScript refuses such a call, but a value of
 * type `any`, such as one from `JSON.parse`, can still be a text or a number.
 */
export type NotAList = TaggedUnion<{ NotAList: object }>;

/** The failure of an input that is not a list. */
export const notAList = (): NotAList => ({ _tag: "NotAList" });

/**
 * Whether an input is an array. A text such as `"ab"` has a length and
 * characters, but it is not a list of names, and neither is a `Set`.
 */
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

/** Whether two lists have as many items as each other. */
export const haveSameLength = (
  left: ReadonlyArray<unknown>,
  right: ReadonlyArray<unknown>,
): boolean => left.length === right.length;
