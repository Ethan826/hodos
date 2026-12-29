import type { Given, Waiting } from "../../../domain/route-zipper.ts";
import type { Tree } from "../../../domain/tree.ts";
import type { Zipper } from "../../../domain/zipper.ts";
import * as changing from "../../zipper/changing.ts";
import * as replacing from "../../zipper/replacing.ts";

// The functions of the entry `hodos-path/zipper` with the zipper last, as
// fp-ts has it. They throw a plain Error with a coded cause for a value of the
// wrong kind.

/**
 * Gives the value at the focus to `change`, and puts what it returns in its
 * place. Everything else stays as it was.
 */
export const edit =
  <A>(change: (value: A) => A) =>
  <N, W>(focused: Waiting<N, A, W>): Given<N, A, W> =>
    replacing.edit<N, A, W>(focused, change);

/** Puts another tree at the focus. The entry keeps its name. */
export const replace =
  <N, A>(tree: Tree<N, A>) =>
  <W>(focused: Waiting<N, A, W>): Given<N, A, W> =>
    replacing.replace<N, A, W>(focused, tree);

/**
 * Gives every entry of the whole tree a new value, worked out from a zipper
 * at that entry, and keeps the names, the order, and the focus. `change`
 * always sees the old values.
 */
export const extend =
  <N, A, B>(change: (focused: Zipper<N, A>) => B) =>
  <W>(focused: Waiting<N, A, W>): Given<N, B, W> =>
    changing.extend<N, A, B, W>(focused, change);

/** Changes the value of every entry, one at a time. */
export const map =
  <A, B>(change: (value: A) => B) =>
  <N, W>(focused: Waiting<N, A, W>): Given<N, B, W> =>
    changing.map<N, A, B, W>(focused, change);
