import type { Given, Waiting } from "../../../domain/route-zipper.ts";
import { Effect } from "effect";
import type { Types } from "effect";
import { identity } from "../../../domain/flow.ts";
import { traversalOrThrow } from "../../zipper/changing.ts";

/** How many of the effects run at once. Without it, one at a time. */
export interface TraverseOptions {
  readonly concurrency?: Types.Concurrency | undefined;
}

/**
 * Runs an effect for the value of every entry of the whole tree, and collects
 * what the effects give in a zipper with the same names, order, and focus.
 * The errors and the services of the step are those of the result. The order
 * is that of an indented list, from the top: an entry, then the entries below
 * it.
 *
 * This is `Effect.forEach` over the values, with its option `concurrency`.
 * Without it, one effect runs at a time, and none starts after a failure.
 * With it, a failure interrupts the effects that are running.
 */
export const traverse = <N, A, B, E, R, W>(
  focused: Waiting<N, A, W>,
  step: (value: A) => Effect.Effect<B, E, R>,
  options: TraverseOptions = {},
): Effect.Effect<Given<N, B, W>, E, R> => {
  const { values, step: run, put } = traversalOrThrow(focused, step);
  // An object of the caller can have more options, such as `discard`, which
  // would leave the zipper without its values.
  const { concurrency } = options;
  return Effect.map(Effect.forEach(values, run, { concurrency }), put<B>);
};

/**
 * Turns a tree of effects into one effect with a tree. It is `traverse` with
 * a step that changes nothing. An effect is a description, so none of them
 * has started, and `concurrency` still limits how many run at once.
 */
export const sequence = <N, B, E, R, W>(
  focused: Waiting<N, Effect.Effect<B, E, R>, W>,
  options?: TraverseOptions,
): Effect.Effect<Given<N, B, W>, E, R> =>
  traverse<N, Effect.Effect<B, E, R>, B, E, R, W>(focused, identity, options);
