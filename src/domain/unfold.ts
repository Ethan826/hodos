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
 * state, or `None` to stop. Starting at 0, a step that yields `[n, n + 1]`
 * until `n` reaches 3 makes `[0, 1, 2]`. The list and step calls match
 * Effect's `Array.unfold` for lists of fewer than 2 ** 32 items. A thrown
 * error reaches the caller.
 *
 * Each doubling runs the previous step sequence twice, starting its second
 * half only if the first can continue. The fixed number of doublings bounds
 * stack depth independently of the list length. Joining the halves at each
 * level gives an O(n log n) time bound for n items, excluding work in `step`.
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

const emptyItems = (): ReadonlyArray<never> => [];

/** A run of at most one step. */
const once =
  <A, B>(step: (state: B) => Option<readonly [A, B]>): Runner<A, B> =>
  state => {
    const made = step(state);
    if (!isSome(made)) return { items: emptyItems(), next: none() };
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
