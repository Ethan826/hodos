/** A whole number as JavaScript writes the index of an item. */
const decimal = /^(?:0|[1-9][0-9]*)$/u;

/**
 * The index of each item that exists, in order. In `["a", , "b"]` they are 0
 * and 2. An array can also have properties beside its items, such as the
 * `index` that `text.match(pattern)` adds, and those are left out. The time
 * is in proportion to what exists, so `new Array(1e8)` costs nothing.
 */
const indicesOf = (items: ReadonlyArray<unknown>): ReadonlyArray<number> => {
  const isIndex = (property: string) =>
    decimal.test(property) && Number(property) < items.length;
  return Object.getOwnPropertyNames(items).filter(isIndex).map(Number);
};

/**
 * Whether a list has a hole, which is a place with no item. A sparse array
 * such as `new Array(3)` has three, and it passes the type checker.
 */
export const hasHole = (items: ReadonlyArray<unknown>): boolean =>
  indicesOf(items).length !== items.length;

/** Copies the items of a list that exist, in order, and nothing else. */
export const withoutHoles = <Item>(
  items: ReadonlyArray<Item>,
): ReadonlyArray<Item> => {
  const itemAt = (index: number) => items.slice(index, index + 1);
  return indicesOf(items).flatMap(itemAt);
};
