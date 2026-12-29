/** The decimal spelling of an array index, before checking its range. */
const indexSpelling = /^(?:0|[1-9][0-9]*)$/u;

/** An array's own `length` is the only string key beside its items. */
const namesBesideItems = 1;

/**
 * Whether a list has a hole, which is a place with no item. A sparse array
 * such as `new Array(3)` has three, and it passes the type checker.
 */
export const hasHole = (items: ReadonlyArray<unknown>): boolean =>
  indicesOf(items).length !== items.length;

/**
 * Whether a list has an item at every index and no named property. For
 * example, `Object.assign(["a"], { extra: "b" })` has a property that would
 * be lost when only the items are written. The result of
 * `"a-b".match(/(a)-(b)/)` has some too, such as `index`. Symbol keys are
 * allowed, including a replacement for `Symbol.iterator`.
 */
export const hasOnlyItems = (items: ReadonlyArray<unknown>): boolean =>
  !hasHole(items)
  && Object.getOwnPropertyNames(items).length
    === items.length + namesBesideItems;

/**
 * Copies the array's own items in index order and drops the holes, so
 * `["a", , "b"]` gives `["a", "b"]`. An item with value `undefined` or
 * `null` still occupies a place in the copy.
 */
export const withoutHoles = <Item>(
  items: ReadonlyArray<Item>,
): ReadonlyArray<Item> => {
  // Each index comes from an own property, so the read always has an item.
  const readItem = (property: string) => itemAt(items, Number(property));
  return indicesOf(items).map(readItem);
};

/**
 * Reads the item at an index that the caller knows to be in the list.
 * TypeScript cannot see that and would add `undefined` to the type. The
 * generic index only gets past the type checker, and checks nothing.
 */
export const itemAt = <Item, Index extends number>(
  items: ReadonlyArray<Item>,
  index: Index,
): ReadonlyArray<Item>[Index] => items[index];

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
