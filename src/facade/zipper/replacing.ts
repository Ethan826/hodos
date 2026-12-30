import type { Given, Waiting } from "../../domain/route-zipper.ts";
import { pipe } from "../../domain/flow.ts";
import { isSingleton } from "../../domain/list.ts";
import type { Tree } from "../../domain/tree.ts";
import type { Zipper } from "../../domain/zipper.ts";
import { editFocus, replaceFocus } from "../../features/checked-zippers.ts";
import {
  changeFailure,
  replaceFailure,
} from "../../format/public-zipper-failure.ts";
import { valueOrThrow } from "../throwing.ts";

// These functions fail only for a value of the wrong kind, so they have no
// safe form.

/** The arguments of `edit` in both call styles. */
type Edited<N, A> =
  | readonly [change: (value: A) => A]
  | readonly [focused: Zipper<N, A>, change: (value: A) => A];

const replacedOrThrow = /* @__PURE__ */ valueOrThrow(replaceFailure);
const changedOrThrow = /* @__PURE__ */ valueOrThrow(changeFailure);

/**
 * Waits for a zipper and changes the value at its focus. Use it in a pipe:
 * `pipe(focused, edit(change))`. The new value has the type of the old one,
 * because the rest of the tree still has that type. The edit keeps the
 * entry's name and the known way to the focus in a tree of routes. Use
 * `map` to change the value type throughout the tree.
 *
 * When it gets the zipper, it throws a plain `Error` whose `cause` has the code
 * `NotAZipper` or `NotAFunction` for a value of the wrong kind. An exception
 * from `change` reaches the caller unchanged.
 */
export function edit<A>(
  change: (value: A) => A,
): <N, W>(focused: Waiting<N, A, W>) => Given<N, A, W>;
/**
 * Gives the value at the focus to `change`, and puts what it returns in its
 * place. The entry keeps its name, and everything else stays as it was. The
 * new value has the type of the old one, because the rest of the tree has it
 * too. `map` changes every value, and can change the type.
 *
 * It throws a plain `Error` whose `cause` has the code `NotAZipper` or
 * `NotAFunction` for a value of the wrong kind. An exception from `change`
 * reaches the caller unchanged.
 */
export function edit<N, A, W>(
  focused: Waiting<N, A, W>,
  change: (value: A) => A,
): Given<N, A, W>;
/** The overloads preserve the way in either call style. */
export function edit<N, A>(...input: Edited<N, A>): unknown {
  return isWaiting(input) ? editing(...input) : editAt(...input);
}

/**
 * Puts another tree at the focus, with its value and everything below it. The
 * entry keeps its name, and the rest of the whole tree stays as it was. It
 * throws a plain `Error` whose `cause` has the code `NotAZipper` or
 * `NotATree` for a value of the wrong kind.
 */
export function replace<N, A, W>(
  focused: Waiting<N, A, W>,
  tree: Tree<NoInfer<N>, NoInfer<A>>,
): Given<N, A, W>;
/** The core knows nothing of ways, so the type above adds them. */
export function replace<N, A>(
  focused: Zipper<N, A>,
  tree: Tree<N, A>,
): unknown {
  return pipe(replaceFocus(focused, tree), replacedOrThrow);
}

/** Whether `edit` got only the change, and waits for the zipper. */
const isWaiting = <N, A>(
  input: Edited<N, A>,
): input is readonly [change: (value: A) => A] => isSingleton(input);

const editAt = <N, A>(
  focused: Zipper<N, A>,
  change: (value: A) => A,
): Zipper<N, A> => pipe(editFocus(focused, change), changedOrThrow);

const editing =
  <A>(change: (value: A) => A) =>
  <N>(focused: Zipper<N, A>): Zipper<N, A> =>
    editAt(focused, change);
