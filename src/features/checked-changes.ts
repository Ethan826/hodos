import { pipe } from "../domain/flow.ts";
import type { NotAFunction } from "../domain/function-kind.ts";
import { checkFunction } from "../domain/function-kind.ts";
import type { Result } from "../domain/result.ts";
import { flatMap, map } from "../domain/result.ts";
import type { Zipper } from "../domain/zipper.ts";
import * as extension from "../domain/zipper-extend.ts";
import type { NotAZipper } from "../domain/zipper-kind.ts";
import { checkZipper } from "../domain/zipper-kind.ts";
import { fill, valuesOf } from "../domain/zipper-rebuild.ts";

// The functions that look at every entry of a tree.

/** Checks the arguments before computing a value from each entry's zipper. */
export const extendWith = <N, A, B>(
  zipper: Zipper<N, A>,
  change: (zipper: Zipper<N, A>) => B,
) => {
  const run = (checked: typeof change) =>
    pipe(zipper, extension.extend(checked));
  return withCheckedChange(zipper, change, run);
};

/** Checks the arguments before applying the function to each old value. */
export const mapWith = <N, A, B>(
  zipper: Zipper<N, A>,
  change: (value: A) => B,
) => {
  const run = (checked: typeof change) => pipe(zipper, extension.map(checked));
  return withCheckedChange(zipper, change, run);
};

/**
 * What a library needs to run a step for each value in its own way: the list
 * of the values, the step, and the function that puts the new values into a
 * zipper with the same focus. The new list needs one value for each old one.
 */
export interface Traversal<N, A, C> {
  readonly values: ReadonlyArray<A>;
  readonly step: (value: A) => C;
  readonly put: <B>(values: ReadonlyArray<B>) => Zipper<N, B>;
}

/** Checks a zipper and a step, and takes them apart for a traversal. */
export const traversalOf = <N, A, C>(
  zipper: Zipper<N, A>,
  step: (value: A) => C,
): Result<Traversal<N, A, C>, NotAZipper | NotAFunction> => {
  const prepare = (checked: typeof step): Traversal<N, A, C> => {
    // A library can pass more arguments, such as the index of the value.
    const runStep = (value: A) => checked(value);
    const put = <B>(values: ReadonlyArray<B>) => fill(zipper, values);
    return { values: valuesOf(zipper), step: runStep, put };
  };
  return withCheckedChange(zipper, step, prepare);
};

/** Checks the zipper first, then its change, before running the operation. */
const withCheckedChange = <F, Changed>(
  zipper: unknown,
  change: F,
  run: (change: F) => Changed,
): Result<Changed, NotAZipper | NotAFunction> => {
  const checkGiven = () => checkFunction(change);
  return pipe(zipper, checkZipper, flatMap(checkGiven), map(run));
};
