import { pipe } from "../../domain/flow.ts";
import type { Given, Waiting } from "../../domain/route-zipper.ts";
import type { Zipper } from "../../domain/zipper.ts";
import type { Traversal } from "../../features/checked-changes.ts";
import * as core from "../../features/checked-changes.ts";
import { changeFailure } from "../../format/public-zipper-failure.ts";
import { valueOrThrow } from "../throwing.ts";

// These functions fail only for a value of the wrong kind, so they have no
// safe form.
//
// They take the zipper first, as `safeDown` and `replace` do. Effect's `map`
// also has a form for `pipe`, which gets the value last. This module leaves
// that form out. It can come later without breaking a program.

/** A traversal that keeps the zipper's kind and any typed route way. */
export interface TypedTraversal<N, A, W, C> extends Omit<
  Traversal<unknown, A, C>,
  "put"
> {
  readonly put: <B>(values: ReadonlyArray<B>) => Given<N, B, W>;
}

const changedOrThrow = /* @__PURE__ */ valueOrThrow(changeFailure);

/**
 * Gives every entry of the whole tree a new value, and keeps the names, the
 * order, and the focus. `change` gets a zipper at the entry, so the new value
 * can depend on what is below the entry, above it, and beside it. It always
 * sees the old values. On a tree of routes, TypeScript remembers the way
 * to the returned focus. The callback can run at any entry, so the type of
 * the zipper it gets has no known way.
 *
 * You can rely on three laws. `extend(focused, extract)` changes nothing.
 * `extract(extend(focused, change))` is `change(focused)`. Two calls of
 * `extend` one after the other are one call, so
 * `extend(extend(focused, first), second)` gives the same values as
 * `extend(focused, here => second(extend(here, first)))`. A context with a
 * current place that has such an `extract` and `extend` is called a comonad.
 *
 * `change` is called once for each entry, in no promised order, so it should
 * be pure. The time grows a little faster than the number of entries, as
 * n log n, and the time that `change` takes comes on top. A `change` that
 * reads everything below its entry reads a deep entry once for each folder
 * above it.
 *
 * It throws a plain `Error` whose `cause` has the code `NotAZipper` or
 * `NotAFunction` for a value of the wrong kind. An exception from `change`
 * reaches the caller unchanged.
 *
 * @example
 * ```ts
 * const countChildren = (focused: Zipper<Segment<"posix">, number>) =>
 *   children(focused).length;
 * const counts = extend(zipper(project), countChildren);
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
 * Gives each entry of the whole tree the result of applying `change` to its
 * old value. It keeps the names, their order, and the focus, including its
 * known way on a tree of routes. It uses `extend` with a function that reads
 * only the value at the focus.
 *
 * It calls `change` once per entry in an unspecified order, so `change`
 * should be pure. The time grows as n log n in the number of entries, plus
 * the time spent in `change`.
 *
 * It throws a plain `Error` whose `cause` has the code `NotAZipper` or
 * `NotAFunction` for a value of the wrong kind. An exception from `change`
 * reaches the caller unchanged.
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
 * Checks the zipper and step in that order, then prepares the values and
 * rebuild function. Invalid inputs throw with cause code `NotAZipper` or
 * `NotAFunction`.
 *
 * `put` keeps the names, focus, and typed route way. Give it one new value for
 * each old one, in the same order. If the list is too short, the last entries
 * get `undefined`.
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
