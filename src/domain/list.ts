import { hasOnlyItems, itemAt } from "./holes.ts";
import type { Option } from "./option.ts";
import { none, some } from "./option.ts";
import type { TaggedUnion } from "./tagged.ts";

/**
 * A constructor that takes an array reports this failure for any other input.
 * An operation that also accepts a `Set` or a generator reports it for a
 * non-iterable or for text, including `new String("ab")`. Both report it for
 * an array with a hole, such as `new Array(3)`.
 */
export type NotAList = TaggedUnion<{ NotAList: object }>;

/** How many items a pair has. */
const pairLength = 2;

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
  const readItem = (index: number) => list[index];
  return mapIndices(list, readItem);
};

/**
 * Calls a function for each index in order, including any holes. The array's
 * iterator and property order have no effect.
 */
export const mapIndices = <Mapped>(
  list: ReadonlyArray<unknown>,
  atIndex: (index: number) => Mapped,
): ReadonlyArray<Mapped> => {
  const mapItem = (_: unknown, index: number) => atIndex(index);
  return Array.from({ length: list.length }, mapItem);
};

/** A list that has at least one item. */
export type NonEmpty<Item> = readonly [Item, ...ReadonlyArray<Item>];

/** Whether a list has an item. */
export const isNonEmpty = (list: ReadonlyArray<unknown>): boolean =>
  list.length > 0;

/** Whether a list has exactly one item. */
export const isSingleton = (list: ReadonlyArray<unknown>): boolean =>
  list.length === 1;

/** Whether a list has exactly two items. */
export const isPair = (
  list: ReadonlyArray<unknown>,
): list is readonly [unknown, unknown] => list.length === pairLength;

/**
 * Whether an input is an array of two items and nothing more. A hole or an
 * extra string key would lose data.
 */
export const isPlainPair = (
  value: unknown,
): value is readonly [unknown, unknown] =>
  isList(value) && isPair(value) && hasOnlyItems(value);

/**
 * Copies the two items of a pair by index, because an array's iterator can
 * yield different items.
 */
export const pairItems = (
  value: unknown,
): Option<readonly [unknown, unknown]> => {
  if (!isPlainPair(value)) return none();
  const { 0: first, 1: second } = value;
  return some([first, second]);
};

/** Whether two lists have as many items as each other. */
export const haveSameLength = (
  left: ReadonlyArray<unknown>,
  right: ReadonlyArray<unknown>,
): boolean => left.length === right.length;

/** How many items a list has, as Effect's `Array.length` says it. */
export const length = (list: ReadonlyArray<unknown>): number => list.length;

/**
 * The last item of a dense list, or `None` for an empty list. Like Effect's
 * `Array.last`, it keeps `null` and `undefined` when they occupy that index.
 */
export const last = <Item>(list: ReadonlyArray<Item>): Option<Item> =>
  isNonEmpty(list) ? some(itemAt(list, list.length - 1)) : none();

/**
 * Finds the first matching item's index, or returns `None` when absent, as
 * Effect's `Array.findFirstIndex` does.
 */
export const findFirstIndex =
  <Item>(matches: (item: Item, index: number) => boolean) =>
  (items: ReadonlyArray<Item>): Option<number> => {
    const index = items.findIndex(matches);
    return index < 0 ? none() : some(index);
  };
