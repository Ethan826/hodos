import { pipe } from "./flow.ts";
import { itemAt } from "./holes.ts";
import { isNonEmpty, length } from "./list.ts";
import type { Applicative } from "./type-classes.ts";
import type { Kind, TypeLambda } from "./type-lambda.ts";
import { doublings } from "./unfold.ts";

/** Two lists are joined into one at a time. */
const pair = 2;

/**
 * Runs a step for each item of a list, and collects what the steps give in
 * one context, in order. With `Option`, for example, `Some(1)` and `Some(2)`
 * become `Some([1, 2])`, and a single `None` makes the whole `None`.
 *
 * The usual definition adds one item after another to a list that it copies
 * each time. That takes time with the square of the length, and for a context
 * that runs later, such as a task, it nests as deep as the list is long. This
 * joins neighbors into lists of two, then those into lists of four, and so
 * on. It is the same by the associativity law, takes time as n log n, and
 * nests only log n deep. The first of two neighbors is always the left
 * operand, so the steps have the order of the list.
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
    return isNonEmpty(joined) ? itemAt(joined, 0) : of([]);
  };

/** Joins the first list with the second, and the third with the fourth. */
const joinNeighbors =
  <List>(join: (left: List, right: List) => List) =>
  (lists: ReadonlyArray<List>): ReadonlyArray<List> => {
    const isLeft = (_: unknown, index: number) => index % pair === 0;
    const joinNext = (left: List, half: number) => {
      const next = half * pair + 1;
      return next < length(lists) ? join(left, itemAt(lists, next)) : left;
    };
    return lists.filter(isLeft).map(joinNext);
  };
