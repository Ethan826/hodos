import type { Entry, Tree } from "./tree.ts";
import { entriesOf, kindOf, makeChecked, refill, valueOf } from "./tree.ts";

// Each function gives a tree with other entries just below its top. The
// caller has checked that all of their names can stand beside each other.

/** Puts another entry at an index. */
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

/** Adds an entry after the others. */
export const addEntry =
  <N, A>(entry: Entry<N, A>) =>
  (tree: Tree<N, A>): Tree<N, A> =>
    withEntries(tree, [...entriesOf(tree), entry]);

/** Takes out the entry at an index, and keeps the order of the others. */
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
