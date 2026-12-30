import type { Entry, Tree } from "./tree.ts";
import { entriesOf, kindOf, makeChecked, refill, valueOf } from "./tree.ts";

/**
 * Returns a new tree with the entry replaced at the given index. The caller
 * has checked that the replacement's key differs from all other entry keys.
 */
export const setEntry =
  <N, A>(position: number, entry: Entry<N, A>) =>
  (tree: Tree<N, A>): Tree<N, A> => {
    const { keyOf } = kindOf(tree);
    const choose = (old: Entry<N, A>, index: number) =>
      index === position ? entry : old;
    const hasNewKey = (old: Entry<N, A>, index: number) =>
      index === position && keyOf(old.name) !== keyOf(entry.name);
    const entries = entriesOf(tree);
    const changed = entries.map(choose);
    return entries.some(hasNewKey)
      ? withEntries(tree, changed)
      : refill(tree, valueOf(tree), changed);
  };

/**
 * Returns a new tree with the entry appended. The caller has checked that
 * its key is unused.
 */
export const addEntry =
  <N, A>(entry: Entry<N, A>) =>
  (tree: Tree<N, A>): Tree<N, A> =>
    withEntries(tree, [...entriesOf(tree), entry]);

/**
 * Returns a new tree without the entry at the given index.
 * The other entries stay in order.
 */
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
