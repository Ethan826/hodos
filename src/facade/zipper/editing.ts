import type {
  Given,
  GivenRaised,
  GivenRenamed,
  Waiting,
} from "../../domain/route-zipper.ts";
import { pipe } from "../../domain/flow.ts";
import type { Tree } from "../../domain/tree.ts";
import type { Zipper } from "../../domain/zipper.ts";
import type { NameInput } from "../../features/checked-trees.ts";
import * as core from "../../features/checked-zippers.ts";
import type { NameRefusal } from "../../format/coded-failure.ts";
import type {
  NameClash,
  NameTaken,
  NoParent,
  NotATree,
  NotAZipper,
} from "../../format/coded-zipper-failure.ts";
import {
  insertFailure,
  parentFailure,
  renameFailure,
} from "../../format/public-zipper-failure.ts";
import type { SafeResult } from "../safe-result.ts";
import { toSafe } from "../safe-result.ts";

const toInserted = /* @__PURE__ */ toSafe(insertFailure);
const toRemoved = /* @__PURE__ */ toSafe(parentFailure);
const toRenamed = /* @__PURE__ */ toSafe(renameFailure);

/**
 * Adds a tree with a name as the last entry below the focus, and stays at the
 * focus. If an entry there has the name already, the failure has the code
 * `NameTaken`. In a tree of routes, a second parameter beside another one is
 * refused as `SecondParameter`, with the `names` of both.
 *
 * Each call copies the list of entries, so adding many one by one takes time
 * in proportion to the square of their number. Make them with `tree` at once,
 * and put that tree in with `replace`.
 */
export function safeInsert<N, A, W>(
  focused: Waiting<N, A, W>,
  name: NameInput<NoInfer<N>>,
  tree: Tree<NoInfer<N>, NoInfer<A>>,
): SafeResult<
  Given<N, A, W>,
  NameTaken | NameClash<N> | NotAZipper | NameRefusal | NotATree
>;
/** The core knows nothing of ways, so the type above adds them. */
export function safeInsert<N, A>(
  focused: Zipper<N, A>,
  name: unknown,
  tree: Tree<N, A>,
): unknown {
  return pipe(core.insertEntry(focused, name, tree), toInserted);
}

/**
 * Takes out the entry at the focus, with everything below it, and goes to the
 * folder above. The top cannot be taken out. The failure then has the code
 * `NoParent`.
 */
export function safeRemove<N, A, W>(
  focused: Waiting<N, A, W>,
): SafeResult<GivenRaised<N, A, W>, NoParent | NotAZipper>;
/** The core knows nothing of ways, so the type above adds them. */
export function safeRemove<N, A>(focused: Zipper<N, A>): unknown {
  return pipe(core.removeFocus(focused), toRemoved);
}

/**
 * Gives the entry at the focus another name. It keeps its place among the
 * others. The failure has the code `NoParent` at the top, which has no name,
 * and `NameTaken` if another entry of the folder has the name. In a tree of
 * routes, a parameter beside another one is refused as `SecondParameter`, with
 * the `names` of both.
 */
export function safeRename<N, A, W, const Name extends NameInput<NoInfer<N>>>(
  focused: Waiting<N, A, W>,
  name: Name,
): SafeResult<
  GivenRenamed<N, A, W, Name>,
  NoParent | NameTaken | NameClash<N> | NotAZipper | NameRefusal
>;
/** The core knows nothing of ways, so the type above adds them. */
export function safeRename<N, A>(
  focused: Zipper<N, A>,
  name: unknown,
): unknown {
  return pipe(core.renameFocus(focused, name), toRenamed);
}
