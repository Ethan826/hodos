import { itemAt } from "./holes.ts";
import type { Entry, Tree } from "./tree.ts";
import { entriesOf, kindOf, makeChecked, refill, valueOf } from "./tree.ts";

/**
 * Replaces the entry at an existing index. The caller has checked that the
 * replacement's key differs from the keys of all other entries.
 */
export const setEntry =
  <N, A>(position: number, entry: Entry<N, A>) =>
  (tree: Tree<N, A>): Tree<N, A> => {
    const { keyOf } = kindOf(tree);
    const choose = (old: Entry<N, A>, index: number) =>
      index === position ? entry : old;
    const entries = entriesOf(tree);
    const old = itemAt(entries, position);
    const keepsKey = keyOf(old.name) === keyOf(entry.name);
    const changed = entries.map(choose);
    return keepsKey
      ? refill(tree, valueOf(tree), changed)
      : withEntries(tree, changed);
  };

/** Appends an entry whose key the caller has checked is unused. */
export const addEntry =
  <N, A>(entry: Entry<N, A>) =>
  (tree: Tree<N, A>): Tree<N, A> =>
    withEntries(tree, [...entriesOf(tree), entry]);

/** Removes the entry at an existing index and keeps the others in order. */
export const dropEntry =
  (position: number) =>
  <N, A>(tree: Tree<N, A>): Tree<N, A> => {
    const isOther = (_: unknown, index: number) => index !== position;
    return withEntries(tree, entriesOf(tree).filter(isOther));
  };

const withEntries = <N, A>(
  tree: Tree<N, A>,
  entries: ReadonlyArray<Entry<N, A>>,
): Tree<N, A> =>
  makeChecked({ kind: kindOf(tree), value: valueOf(tree), entries });
