import { pipe } from "../domain/flow.ts";
import type { NotAFunction } from "../domain/function-kind.ts";
import { checkFunction } from "../domain/function-kind.ts";
import type { Result } from "../domain/result.ts";
import { flatMap, map } from "../domain/result.ts";
import type { Zipper } from "../domain/zipper.ts";
import * as extension from "../domain/zipper-extend.ts";
import type { NotAZipper } from "../domain/zipper-kind.ts";
import { checkZipper } from "../domain/zipper-kind.ts";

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

/** Checks the zipper first, then its change, before running the operation. */
const withCheckedChange = <F, Changed>(
  zipper: unknown,
  change: F,
  run: (change: F) => Changed,
): Result<Changed, NotAZipper | NotAFunction> => {
  const checkGiven = () => checkFunction(change);
  return pipe(zipper, checkZipper, flatMap(checkGiven), map(run));
};
