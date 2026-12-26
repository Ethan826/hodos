/** The decimal spelling of an array index, before checking its range. */
const indexSpelling = /^(?:0|[1-9][0-9]*)$/u;

/**
 * Whether a list has a hole, which is a place with no item. A sparse array
 * such as `new Array(3)` has three, and it passes the type checker.
 */
export const hasHole = (items: ReadonlyArray<unknown>): boolean =>
  indicesOf(items).length !== items.length;

/**
 * Copies the array's own items in index order. An item with value
 * `undefined` or `null` still occupies a place in the copy.
 */
export const withoutHoles = <Item>(
  items: ReadonlyArray<Item>,
): ReadonlyArray<Item> => {
  const describeItem = (property: string, position: number) =>
    [
      position,
      {
        value: items[Number(property)],
        enumerable: true,
        writable: true,
        configurable: true,
      },
    ] satisfies readonly [number, PropertyDescriptor];
  const descriptors = Object.fromEntries(indicesOf(items).map(describeItem));
  return Object.defineProperties(new Array<Item>(), descriptors);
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
