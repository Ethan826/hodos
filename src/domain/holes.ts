/**
 * Whether a list has a hole, or a property of its own beside its items. A
 * sparse array such as `new Array(3)` passes the type checker, and so does an
 * array with an added property. `Object.keys` gives only the names that
 * exist, so the check takes time in proportion to them and not to `length`.
 */
export const hasHoles = (items: ReadonlyArray<unknown>): boolean =>
  Object.keys(items).length !== items.length;

/**
 * Copies a list without its holes, and without an added property.
 * `Object.values` reads only what exists, with the items first and in order,
 * so a list of holes costs nothing.
 */
export const withoutHoles = <Item>(
  items: ReadonlyArray<Item>,
): ReadonlyArray<Item> => {
  const isIndex = (key: string) =>
    decimal.test(key) && Number(key) < items.length;
  return Object.values(items).slice(
    0,
    Object.keys(items).filter(isIndex).length,
  );
};

/** A whole number as JavaScript writes the index of an item. */
const decimal = /^(?:0|[1-9][0-9]*)$/u;
