import { pipe } from "./flow.ts";
import { itemAt } from "./holes.ts";
import { isNonEmpty, length } from "./list.ts";
import type { Applicative } from "./type-classes.ts";
import type { Kind, TypeLambda } from "./type-lambda.ts";
import { doublings } from "./unfold.ts";

/** Two lists are joined into one at a time. */
const pair = 2;
const emptyList: ReadonlyArray<never> = [];

/**
 * Runs a step for each item of a list, and collects what the steps give in
 * one context, in order. With `Option`, for example, `Some(1)` and `Some(2)`
 * become `Some([1, 2])`, and a single `None` makes the whole `None`.
 *
 * Adding items one by one copies the accumulated list each time, costing
 * O(n²), and nests a context that runs later, such as a task, O(n) deep.
 * Joining neighbors into lists of two, then four, and so on instead costs
 * O(n log n) in list copying and nests the applicative operations only
 * O(log n) deep.
 *
 * The groups do not change the result. Joining lists is associative: `[1]`
 * with `[2, 3]` gives the same list as `[1, 2]` with `[3]`. By the laws of
 * `Applicative`, this also holds for lists in a context. The earlier group is
 * always the left operand, so the items stay in order.
 */
export const traverseList =
  <F extends TypeLambda>({ map, of, ap }: Applicative<F>) =>
  <X, A, B>(step: (item: A) => Kind<F, X, B>) =>
  (items: ReadonlyArray<A>): Kind<F, X, ReadonlyArray<B>> => {
    type Collected = Kind<F, X, ReadonlyArray<B>>;
    const only = (value: B): ReadonlyArray<B> => [value];
    const start = (item: A): Collected => pipe(step(item), map(only)<X>);
    const append = (left: ReadonlyArray<B>) => (right: ReadonlyArray<B>) =>
      left.concat(right);
    const join = (left: Collected, right: Collected): Collected =>
      pipe(left, map(append)<X>, ap<X, ReadonlyArray<B>>(right));
    const joined = Array.from({ length: doublings }).reduce(
      joinNeighbors(join),
      items.map(start),
    );
    return isNonEmpty(joined) ? itemAt(joined, 0) : of(emptyList);
  };

/** Joins the first list with the second, and the third with the fourth. */
const joinNeighbors =
  <List>(join: (left: List, right: List) => List) =>
  (lists: ReadonlyArray<List>): ReadonlyArray<List> => {
    const isLeft = (_: unknown, index: number) => index % pair === 0;
    const joinNext = (left: List, pairIndex: number) => {
      const next = pairIndex * pair + 1;
      const hasNeighbor = next < length(lists);
      return hasNeighbor ? join(left, itemAt(lists, next)) : left;
    };
    return lists.filter(isLeft).map(joinNext);
  };
