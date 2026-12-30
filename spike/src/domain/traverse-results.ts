import { pipe } from "./flow.ts";
import { none, some } from "./option.ts";
import { itemAt } from "./holes.ts";
import type { Result } from "./result.ts";
import { all, match } from "./result.ts";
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
    const isPastEnd = (position: number) => position >= items.length;
    const takeNext = ({ position, hasFailed }: Progress) =>
      hasFailed || isPastEnd(position)
        ? none()
        : some(withNext(step(itemAt(items, position)), position));
    const start: Progress = { position: 0, hasFailed: false };
    return all(pipe(start, unfold(takeNext)));
  };

/** A result, and where to go on after it. */
const withNext = <A, E>(
  result: Result<A, E>,
  position: number,
): readonly [Result<A, E>, Progress] => {
  const hasFailed = pipe(result, match({ onSuccess: no, onFailure: yes }));
  return [result, { position: position + 1, hasFailed }];
};

const yes = (): boolean => true;
const no = (): boolean => false;
