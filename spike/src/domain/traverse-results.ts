import { pipe } from "./flow.ts";
import { itemAt } from "./holes.ts";
import { length } from "./list.ts";
import { isSome, none, some } from "./option.ts";
import type { Result } from "./result.ts";
import { all, getFailure } from "./result.ts";
import { unfold } from "./unfold.ts";

/** The next item, or a stop after a failure. */
interface Progress {
  readonly position: number;
  readonly hasFailed: boolean;
}

/**
 * Calls a step for each item in order, and collects the values or gives the
 * first failure. No step is called after a failure. `traverseList` cannot
 * promise that for a `Result`, because it knows nothing about failures.
 */
export const traverseResults =
  <A, B, E>(step: (item: A) => Result<B, E>) =>
  (items: ReadonlyArray<A>): Result<ReadonlyArray<B>, E> => {
    const isPastEnd = (position: number) => position >= length(items);
    const read = (position: number) =>
      some(withNext(step(itemAt(items, position)), position));
    const takeNext = ({ position, hasFailed }: Progress) =>
      hasFailed || isPastEnd(position) ? none() : read(position);
    const start: Progress = { position: 0, hasFailed: false };
    return pipe(start, unfold(takeNext), all);
  };

/** A result, and where to go on after it. */
const withNext = <A, E>(
  result: Result<A, E>,
  position: number,
): readonly [Result<A, E>, Progress] => {
  const hasFailed = pipe(result, getFailure, isSome);
  return [result, { position: position + 1, hasFailed }];
};
