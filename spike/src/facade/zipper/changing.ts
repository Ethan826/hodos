import type { Given, Waiting } from "../../domain/route-zipper.ts";
import { pipe } from "../../domain/flow.ts";
import type { Zipper } from "../../domain/zipper.ts";
import type { Traversal } from "../../features/checked-changes.ts";
import * as core from "../../features/checked-changes.ts";
import { changeFailure } from "../../format/public-zipper-failure.ts";
import { valueOrThrow } from "../throwing.ts";

// These functions fail only for a value of the wrong kind, so they have no
// safe form.

const changedOrThrow = /* @__PURE__ */ valueOrThrow(changeFailure);

/** A traversal that gives back the kind of zipper that it got. */
export interface TypedTraversal<N, A, W, C> extends Omit<
  Traversal<unknown, A, C>,
  "put"
> {
  readonly put: <B>(values: ReadonlyArray<B>) => Given<N, B, W>;
}

/**
 * Gives every entry of the whole tree a new value, and keeps the names, the
 * order, and the focus. `change` gets a zipper at the entry, so the new value
 * can depend on what is below the entry, above it, and beside it. It always
 * sees the old values. `extract`, `map`, and `extend` make a zipper a
 * comonad, which is a context with a current place, where every place can be
 * given a value worked out from the whole.
 *
 * `change` is called once for each entry, in no promised order, so it should
 * be pure. The time grows a little faster than the number of entries, as
 * n log n, and the time that `change` takes comes on top. A `change` that
 * reads everything below its entry reads a deep entry once for each folder
 * above it.
 *
 * It throws a plain `Error` whose `cause` has the code `NotAZipper` or
 * `NotAFunction` for a value of the wrong kind.
 *
 * @example
 * ```ts
 * const countBelow = (focused: Zipper<Segment<"posix">, number>) =>
 *   children(focused).length;
 * const counts = extend(zipper(project), countBelow);
 * ```
 * @see Uustalu and Vene, Comonadic notions of computation (2008)
 * https://doi.org/10.1016/j.entcs.2008.05.029
 */
export function extend<N, A, B, W>(
  focused: Waiting<N, A, W>,
  change: (focused: Zipper<N, A>) => B,
): Given<N, B, W>;
/** The core knows nothing of ways, so the type above adds them. */
export function extend<N, A, B>(
  focused: Zipper<N, A>,
  change: (focused: Zipper<N, A>) => B,
): unknown {
  return pipe(core.extendWith(focused, change), changedOrThrow);
}

/**
 * Changes the value of every entry, one at a time, and keeps the names, the
 * order, and the focus. It throws as `extend` does.
 */
export function map<N, A, B, W>(
  focused: Waiting<N, A, W>,
  change: (value: A) => B,
): Given<N, B, W>;
/** The core knows nothing of ways, so the type above adds them. */
export function map<N, A, B>(
  focused: Zipper<N, A>,
  change: (value: A) => B,
): unknown {
  return pipe(core.mapWith(focused, change), changedOrThrow);
}

/**
 * Takes a zipper apart for a traversal, or throws as `extend` does. The
 * zipper that `put` makes knows its way if the first one did.
 */
export function traversalOrThrow<N, A, C, W>(
  focused: Waiting<N, A, W>,
  step: (value: A) => C,
): TypedTraversal<N, A, W, C>;
/** Takes any zipper apart. */
export function traversalOrThrow<N, A, C>(
  focused: Zipper<N, A>,
  step: (value: A) => C,
): unknown {
  return pipe(core.traversalOf(focused, step), changedOrThrow);
}
