import { pipe } from "../../domain/flow.ts";
import { length } from "../../domain/list.ts";
import type { Given, Waiting } from "../../domain/route-zipper.ts";
import { checkConcurrency } from "../../domain/zipper-kind.ts";
import { concurrencyFailure } from "../../format/public-zipper-failure.ts";
import { valueOrThrow } from "../throwing.ts";
import type { TypedTraversal } from "./changing.ts";
import { traversalOrThrow } from "./changing.ts";

// This is the only file of the library that waits for promises. The lint
// allows them here, with a loop and variables, and nowhere else.

/** How many calls run at once: a whole number from 1, or `Infinity`. */
export interface TraverseOptions {
  readonly concurrency?: number | undefined;
}

/** One at a time, as `Effect.forEach` does. This is the only place for it. */
const defaultConcurrency = 1;

const limitOrThrow = /* @__PURE__ */ valueOrThrow(concurrencyFailure);

/**
 * Calls `step` with the value of every entry of the whole tree, waits for what
 * it promises, and gives a zipper with the same names, order, and focus. The
 * calls start in the order of an indented list, from the top: an entry, then
 * the entries below it. One call runs at a time, or as many as `concurrency`
 * says. Hodos reads no file itself. `step` can.
 *
 * The first failure that Hodos learns of ends the traversal. The result is
 * rejected with its reason, and no new call starts. When Hodos learns of it
 * depends on the failure:
 *
 * - A step that throws is known at once. Nothing starts after it.
 * - A rejected promise is known a moment later, because JavaScript tells of it
 *   only after the code that is running now. With one call at a time, nothing
 *   starts in between. With a higher limit, two kinds of call can: the other
 *   calls of the first group, which start together, and a call that follows
 *   one that succeeded just before the rejection. The limit still holds.
 *
 * So if a step throws in that moment, its error is the reason, and not that of
 * the promise that was rejected before. With one call at a time, the reason is
 * always that of the first failure in the order of the tree.
 *
 * Calls that are running go on after a failure, because JavaScript cannot stop
 * them. What they give is dropped.
 *
 * For a value of the wrong kind it throws a plain `Error` at once, as the other
 * functions do, and starts nothing. The `code` of the `cause` is `NotAZipper`,
 * `NotAFunction`, or `InvalidConcurrency` for a limit that is not a whole
 * number from 1 or `Infinity`.
 *
 * @example
 * ```ts
 * const load = (path: string) => readFile(path, "utf8");
 * const contents = await traverseAsync(paths, load, { concurrency: 8 });
 * ```
 */
export const traverseAsync = <N, A, B, W>(
  focused: Waiting<N, A, W>,
  step: (value: A) => Promise<B>,
  { concurrency = defaultConcurrency }: TraverseOptions = {},
): Promise<Given<N, B, W>> => {
  const traversal = traversalOrThrow(focused, step);
  return runAll(traversal, pipe(concurrency, checkConcurrency, limitOrThrow));
};

/**
 * Turns a tree of promises into one promise of a tree. The work of each has
 * started already, so this cannot limit how many run at once. The result is
 * rejected as soon as one of them is. It is `traverseAsync` with a step that
 * changes nothing and no limit, so it takes real promises only. For a tree of
 * functions that start the work, use
 * `traverseAsync(focused, start => start())`, which can limit it.
 */
export const sequenceAsync = <N, B, W>(
  focused: Waiting<N, Promise<B>, W>,
): Promise<Given<N, B, W>> =>
  traverseAsync(focused, promise => promise, { concurrency: Infinity });

/** Starts as many workers as may run at once. They share one list of values. */
const runAll = async <N, A, B, W>(
  { values, step, put }: TypedTraversal<N, A, W, Promise<B>>,
  concurrency: number,
): Promise<Given<N, B, W>> => {
  const results: Array<B> = [];
  const waiting = values.entries();
  let isStopped = false;
  const stop = () => {
    isStopped = true;
  };
  const work = async () => {
    for (const [index, value] of waiting) {
      if (isStopped) return;
      // If the step throws, the worker ends here, and the way stays closed.
      isStopped = true;
      const promise = step(value);
      // Listening to the promise itself is the soonest that it can be known.
      promise.catch(stop);
      isStopped = false;
      results[index] = await promise;
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(concurrency, length(values)) }, work),
  );
  return put(results);
};
