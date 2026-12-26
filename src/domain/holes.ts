/** The decimal spelling of an array index, before checking its range. */
const indexSpelling = /^(?:0|[1-9][0-9]*)$/u;

/**
 * Whether a list has a hole, which is a place with no item. A sparse array
 * such as `new Array(3)` has three, and it passes the type checker.
 */
export const hasHole = (items: ReadonlyArray<unknown>): boolean =>
  indicesOf(items).length !== items.length;

/**
 * Copies the array's own items in index order and drops the holes, so
 * `["a", , "b"]` gives `["a", "b"]`. An item with value `undefined` or
 * `null` still occupies a place in the copy.
 */
export const withoutHoles = <Item>(
  items: ReadonlyArray<Item>,
): ReadonlyArray<Item> => {
  // Each index comes from an own property, so the read always has an item.
  // TypeScript cannot see that and would add `undefined` to the type. The
  // generic index only gets past the type checker, and checks nothing.
  const itemAt = <Index extends number>(
    index: Index,
  ): ReadonlyArray<Item>[Index] => items[index];
  const readItem = (property: string) => itemAt(Number(property));
  return indicesOf(items).map(readItem);
};

/**
 * The indices of the array's own items, in order. `["a", , "b"]` has
 * indices `"0"` and `"2"`. Reading property names includes items marked
 * non-enumerable and visits only existing properties. The filter drops
 * properties beside the items, such as `length` and `index`.
 */
const indicesOf = (items: ReadonlyArray<unknown>): ReadonlyArray<string> => {
  const isIndex = (property: string) =>
    indexSpelling.test(property) && Number(property) < items.length;
  return Object.getOwnPropertyNames(items).filter(isIndex);
};
