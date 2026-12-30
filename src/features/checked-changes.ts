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

/** Gives every entry a value that is worked out from a zipper there. */
export const extendWith = <N, A, B>(
  zipper: Zipper<N, A>,
  change: (zipper: Zipper<N, A>) => B,
) => {
  const run = (checked: typeof change) =>
    pipe(zipper, extension.extend(checked));
  return pipe(checkBoth(zipper, change), map(run));
};

/** Gives every entry a value that is worked out from its old value. */
export const mapWith = <N, A, B>(
  zipper: Zipper<N, A>,
  change: (value: A) => B,
) => {
  const run = (checked: typeof change) => pipe(zipper, extension.map(checked));
  return pipe(checkBoth(zipper, change), map(run));
};

/** Checks a zipper, and then a function that it is to be used with. */
const checkBoth = <F>(
  zipper: unknown,
  change: F,
): Result<F, NotAZipper | NotAFunction> => {
  const checkGiven = () => checkFunction(change);
  return pipe(zipper, checkZipper, flatMap(checkGiven));
};
