import type { Option } from "./option.ts";
import { isSome, none, some } from "./option.ts";

/** What a series of steps gave, and the state after it, if it can go on. */
interface Run<A, B> {
  readonly items: ReadonlyArray<A>;
  readonly next: Option<B>;
}

/** Makes one step or more from a state. */
type Runner<A, B> = (state: B) => Run<A, B>;

/**
 * How often `unfold` doubles its steps. A JavaScript array holds fewer than
 * 2 ** 32 items, so 32 doublings are enough for every list that can exist.
 */
export const doublings = 32;

/**
 * Builds a list by steps from a state. Each step gives an item and the next
 * state, or `None` to stop. `unfold(n => n < 3 ? some([n, n + 1]) : none())`
 * makes `[0, 1, 2]` from 0. This is Effect's `Array.unfold`, with the state
 * last.
 *
 * Effect does it with a loop that adds to an array, which this project does
 * not use. Recursion would need a stack as deep as the list is long. Here one
 * step is doubled to two, those to four, and so on. The second half of a run
 * starts only if the first half can go on. So the stack is never deeper than
 * the fixed number of doublings, and the steps are those of the loop. Joining
 * the halves copies each item once for each doubling below the length of the
 * list, so the time grows as n log n.
 */
export const unfold = <A, B>(
  step: (state: B) => Option<readonly [A, B]>,
): ((state: B) => ReadonlyArray<A>) => {
  const run = Array.from({ length: doublings }).reduce<Runner<A, B>>(
    twice,
    once(step),
  );
  return state => run(state).items;
};

/** A run of at most one step. */
const once =
  <A, B>(step: (state: B) => Option<readonly [A, B]>): Runner<A, B> =>
  state => {
    const made = step(state);
    if (!isSome(made)) return { items: [], next: none() };
    const [item, next] = made.value;
    return { items: [item], next: some(next) };
  };

/** Makes a run, and then another one if the first can go on. */
const twice =
  <A, B>(run: Runner<A, B>): Runner<A, B> =>
  state => {
    const first = run(state);
    if (!isSome(first.next)) return first;
    const second = run(first.next.value);
    return { items: first.items.concat(second.items), next: second.next };
  };
