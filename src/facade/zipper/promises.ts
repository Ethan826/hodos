import { identity, pipe } from "../../domain/flow.ts";
import { length } from "../../domain/list.ts";
import type { Given, Waiting } from "../../domain/route-zipper.ts";
import { checkConcurrency } from "../../domain/zipper-kind.ts";
import { concurrencyFailure } from "../../format/public-zipper-failure.ts";
import { valueOrThrow } from "../throwing.ts";
import type { TypedTraversal } from "./changing.ts";
import { traversalOrThrow } from "./changing.ts";

// This is the only file of the library that waits for promises. The lint
// allows them here, with a loop and variables, and nowhere else.

/** The limit on calls at once, a positive safe integer or `Infinity`. */
export interface TraverseOptions {
  readonly concurrency?: number | undefined;
}

/** One at a time, as `Effect.forEach` does. This is the only place for it. */
const defaultConcurrency = 1;

const limitOrThrow = /* @__PURE__ */ valueOrThrow(concurrencyFailure);

/**
 * Calls `step` with the value of every entry of the whole tree, waits for what
 * it promises, and gives a zipper with the same names, order, and focus. The
 * calls start at the root and visit each entry before its children, in their
 * original order. Each call receives only the value. `step` does the work,
 * such as reading a file, and must return a real `Promise`. Objects that
 * merely have a `then` method are outside the supported input domain.
 * `concurrency` limits simultaneous calls and defaults to one when omitted
 * or `undefined`.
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
 * A throw before the rejection handler runs wins, even if the promise had
 * already rejected. With one call at a time, the reason is always that of the
 * first failure in tree order.
 *
 * Calls that are running go on after a failure, because JavaScript cannot stop
 * them. What they give is dropped.
 *
 * For a value of the wrong kind it throws a plain `Error` at once, as the other
 * functions do, and starts nothing. The `code` of the `cause` is `NotAZipper`,
 * `NotAFunction`, or `InvalidConcurrency` for a limit that is not a whole
 * number from 1 through `Number.MAX_SAFE_INTEGER` or `Infinity`. The checks
 * run in that order. On route trees the returned zipper retains its typed way.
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
 * started already, so this calls `traverseAsync` with each promise as it is
 * and no concurrency limit. Each value must be a real `Promise`. Objects
 * that merely have a `then` method are outside the supported input domain.
 * The result is rejected with the first observed rejection, even if some
 * promises never settle. The names, order, focus, and typed route way are
 * preserved. A value of the wrong kind throws immediately with `NotAZipper`
 * as the cause code.
 * For a tree of functions that start work, `traverseAsync(focused, start =>
 * start())` can limit how many run at once.
 */
export const sequenceAsync = <N, B, W>(
  focused: Waiting<N, Promise<B>, W>,
): Promise<Given<N, B, W>> =>
  traverseAsync(focused, identity, { concurrency: Infinity });

/** Starts as many workers as may run at once. They share one list of values. */
const runAll = <N, A, B, W>(
  { values, step, put }: TypedTraversal<N, A, W, Promise<B>>,
  concurrency: number,
): Promise<Given<N, B, W>> => {
  const results: Array<B> = [];
  const waiting = values.entries();
  const calls = observeFailures(step);
  const work = async () => {
    for (const [index, value] of waiting) {
      if (calls.stopped()) return;
      results[index] = await calls.start(value);
    }
  };
  const workers = Promise.all(
    Array.from({ length: Math.min(concurrency, length(values)) }, work),
  );
  const finish = () => put(results);
  return workers.catch(calls.firstFailure(workers)).then(finish);
};

/** Records failures in observation order, before awaiting can reorder them. */
const observeFailures = <A, B>(step: (value: A) => Promise<B>) => {
  // True during the call to step and stays true if it throws. Other workers
  // then stop, and the worker that called step reports the throw.
  let stepHasNotReturned = false;
  let firstRejected: Promise<B> | undefined;
  const start = (value: A) => {
    stepHasNotReturned = true;
    const promise = step(value);
    stepHasNotReturned = false;
    const stop = () => {
      if (!stepHasNotReturned) firstRejected ??= promise;
    };
    // Awaiting a subclass can observe its rejection later than catch does.
    promise.catch(stop);
    return promise;
  };
  const stopped = () => stepHasNotReturned || firstRejected !== undefined;
  const firstFailure =
    <C>(workers: Promise<C>) =>
    (): Promise<B | C> =>
      firstRejected ?? workers;
  return { start, stopped, firstFailure };
};
