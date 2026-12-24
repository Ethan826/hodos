/**
 * Copies a list without its holes. A sparse array passes the type checker,
 * and `filter` visits only the elements that exist.
 */
export const withoutHoles = <Item>(
  items: ReadonlyArray<Item>,
): ReadonlyArray<Item> => items.filter(isPresent);

/** Keeps every element that `filter` visits, which is every one but a hole. */
const isPresent = (): boolean => true;
