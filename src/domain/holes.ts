import { fromNullishOr, match } from "./option.ts";

/** The decimal spelling of an array index, before checking its range. */
const indexSpelling = /^(?:0|[1-9][0-9]*)$/u;
const noItems: ReadonlyArray<never> = [];

/**
 * Whether a list has a hole, which is a place with no item. A sparse array
 * such as `new Array(3)` has three, and it passes the type checker.
 */
export const hasHole = (items: ReadonlyArray<unknown>): boolean =>
  indicesOf(items).length !== items.length;

/** Copies the checked names that exist, in index order. */
export const withoutHoles = <Item extends object>(
  items: ReadonlyArray<Item>,
): ReadonlyArray<Item> => {
  const keepItem = (item: Item): ReadonlyArray<Item> => [item];
  const skipItem = () => noItems;
  const collectItem = match({ onNone: skipItem, onSome: keepItem });
  const itemAt = (property: string) => {
    const item = fromNullishOr(items[Number(property)]);
    return collectItem(item);
  };
  return indicesOf(items).flatMap(itemAt);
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
