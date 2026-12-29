import { pipe } from "../domain/flow.ts";
import type { InvalidRoute } from "../domain/invalid-route.ts";
import type { Result } from "../domain/result.ts";
import { flatMap, map } from "../domain/result.ts";
import type { PathPiece } from "../domain/route-pieces.ts";
import type { AnyRoute } from "../domain/route.ts";
import { routeOfPieces } from "../domain/route.ts";
import type { Zipper } from "../domain/zipper.ts";
import { segments } from "../domain/zipper.ts";
import * as extension from "../domain/zipper-extend.ts";
import type { NotAChange, NotAZipper } from "../domain/zipper-kind.ts";
import { checkChange, checkZipper } from "../domain/zipper-kind.ts";
import { fill, valuesOf } from "../domain/zipper-rebuild.ts";

// The functions that look at every entry of a tree, and the route of one.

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
): Result<Traversal<N, A, C>, NotAZipper | NotAChange> => {
  const prepare = (checked: typeof step): Traversal<N, A, C> => ({
    values: valuesOf(zipper),
    // A library can pass more arguments, such as the index of the value.
    step: value => checked(value),
    put: values => fill(zipper, values),
  });
  return pipe(checkBoth(zipper, step), map(prepare));
};

/** Makes the route from the top of a tree of routes to the focus. */
export const routeAt = (
  zipper: Zipper<PathPiece, unknown>,
): Result<AnyRoute, InvalidRoute> => routeOfPieces(segments(zipper));

/** Checks a zipper, and then a function that it is to be used with. */
const checkBoth = <F>(
  zipper: unknown,
  change: F,
): Result<F, NotAZipper | NotAChange> => {
  const checkGiven = () => checkChange(change);
  return pipe(zipper, checkZipper, flatMap(checkGiven));
};
