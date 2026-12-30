import { pipe } from "./flow.ts";
import { itemAt } from "./holes.ts";
import { isNonEmpty, length } from "./list.ts";
import type { Option } from "./option.ts";
import {
  flatMap,
  fromNullishOr,
  getOrElse,
  map,
  none,
  some,
} from "./option.ts";
import type { Entry } from "./tree.ts";
import { entriesOf, entryOf, refill, sizeOf } from "./tree.ts";
import { unfold } from "./unfold.ts";
import type { Place, Zipper } from "./zipper.ts";
import {
  atTop,
  enter,
  extract,
  focusOf,
  placeOf,
  placesOf,
  top,
} from "./zipper.ts";

/**
 * An entry of the whole tree, as a zipper that can look around. `order` is
 * its number in reading order, from 0 at the top: an entry comes before the
 * entries below it, and those come in their order, as in an indented list.
 */
export interface Stop<in out N, out A> {
  readonly zipper: Zipper<N, A>;
  readonly order: number;
}

/** An entry below the top, which has a name. */
interface NamedStop<in out N, out A> extends Stop<N, A> {
  readonly name: N;
}

/** All the entries that are equally far below the top, in order. */
type Level<N, A> = ReadonlyArray<NamedStop<N, A>>;

/** The next entry of a level to make, and where the entries below it start. */
interface Cursor {
  readonly position: number;
  readonly start: number;
}

const empty: ReadonlyArray<never> = [];

/**
 * Gives every entry of the whole tree the value that `valueAt` has for it,
 * and keeps the names, the order, and the focus. It calls `valueAt` once for
 * each entry.
 *
 * It makes the zippers level by level from the top, and then the new trees
 * from the lowest level up, so that the trees below an entry are there when
 * the entry is made.
 */
export const rebuild =
  <N, A, B>(valueAt: (stop: Stop<N, A>) => B) =>
  (zipper: Zipper<N, A>): Zipper<N, B> => {
    const first = firstStop(zipper);
    const below = levelsBelow(first);
    const entries = below.reduceRight(rebuildLevel(valueAt), empty);
    const rebuilt = refill(focusOf(first.zipper), valueAt(first), entries);
    return placesOf(zipper).reduceRight(enterAgain, atTop(rebuilt));
  };

/** The values of all entries of the whole tree, in reading order. */
export const valuesOf = <N, A>(zipper: Zipper<N, A>): ReadonlyArray<A> => {
  const first = firstStop(zipper);
  return [first, ...levelsBelow(first).flat()].sort(byOrder).map(valueAtStop);
};

/**
 * Gives the entries of the whole tree new values, in the order of `valuesOf`.
 * The caller must pass a dense list with exactly one value for each entry,
 * so every reading-order index is present. A value may be `undefined`.
 */
export const fill = <N, A, B>(
  zipper: Zipper<N, A>,
  values: ReadonlyArray<B>,
): Zipper<N, B> => {
  const valueAt = ({ order }: Stop<N, A>) => itemAt(values, order);
  return pipe(zipper, rebuild(valueAt));
};

const firstStop = <N, A>(zipper: Zipper<N, A>): Stop<N, A> => ({
  zipper: top(zipper),
  order: 0,
});

const valueAtStop = <N, A>({ zipper }: Stop<N, A>): A => extract(zipper);

const byOrder = <N>(left: Stop<N, unknown>, right: Stop<N, unknown>): number =>
  left.order - right.order;

const levelsBelow = <N, A>(first: Stop<N, A>): ReadonlyArray<Level<N, A>> =>
  pipe(stopsBelow(first), unfold(nextLevel<N, A>));

/**
 * The entries just below a stop. The first has the next number, and each
 * other one the number after everything below the one before it.
 */
const stopsBelow = <N, A>({ zipper, order }: Stop<N, A>): Level<N, A> => {
  const tree = focusOf(zipper);
  const cursor: Cursor = { position: 0, start: order + 1 };
  // Most entries have nothing below them, and need no `unfold`.
  return isNonEmpty(entriesOf(tree))
    ? pipe(cursor, unfold(stopIn(zipper)))
    : empty;
};

/**
 * Gives the stop at a cursor below `above`, and the cursor of the next one. The
 * place that `enter` makes has the name of the entry.
 */
const stopIn =
  <N, A>(above: Zipper<N, A>) =>
  ({ position, start }: Cursor) => {
    const numberChild = (zipper: Zipper<N, A>) => {
      const size = pipe(zipper, focusOf, sizeOf);
      const next = { position: position + 1, start: start + size };
      const named = ({
        name,
      }: Place<N, A>): readonly [NamedStop<N, A>, Cursor] => [
        { name, zipper, order: start },
        next,
      ];
      return pipe(placeOf(zipper), map(named));
    };
    return pipe(above, enter(position), flatMap(numberChild));
  };

/** Gives a level that has entries, and all the entries just below them. */
const nextLevel = <N, A>(
  level: Level<N, A>,
): Option<readonly [Level<N, A>, Level<N, A>]> =>
  isNonEmpty(level) ? some([level, level.flatMap(stopsBelow)]) : none();

/**
 * Makes the new entries of a level. `below` has the new entries of the next
 * level, first those of the first folder, then those of the second. The
 * cursor counts how many of them the folders before took.
 */
const rebuildLevel =
  <N, A, B>(valueAt: (stop: Stop<N, A>) => B) =>
  (
    below: ReadonlyArray<Entry<N, B>>,
    level: Level<N, A>,
  ): ReadonlyArray<Entry<N, B>> => {
    const rebuildAt = ({ position, start }: Cursor) => {
      const make = (stop: NamedStop<N, A>): readonly [Entry<N, B>, Cursor] => {
        const old = focusOf(stop.zipper);
        const end = start + length(entriesOf(old));
        const tree = refill(old, valueAt(stop), below.slice(start, end));
        const next: Cursor = { position: position + 1, start: end };
        return [entryOf(stop.name, tree), next];
      };
      return pipe(level[position], fromNullishOr, map(make));
    };
    const cursor: Cursor = { position: 0, start: 0 };
    return pipe(cursor, unfold(rebuildAt));
  };

/**
 * Goes down by index on the way back to the focus. The new tree has an entry
 * wherever the old one had, so the way is always there. TypeScript cannot see
 * that, so for an index with no entry this stays where it is.
 */
const enterAgain = <N, B>(
  above: Zipper<N, B>,
  { position }: Place<N, unknown>,
): Zipper<N, B> => {
  const stay = () => above;
  return pipe(above, enter(position), getOrElse(stay));
};
