import { pipe } from "./flow.ts";
import type { Zipper } from "./zipper.ts";
import { extract } from "./zipper.ts";
import type { Stop } from "./zipper-rebuild.ts";
import { rebuild } from "./zipper-rebuild.ts";

/**
 * Gives every entry of the whole tree a new value, which `change` works out
 * from a zipper at that entry. So the new value can depend on everything
 * below the entry, above it, and beside it. The names, the order, and the
 * focus stay as they are. `change` always sees the old values. It is called
 * once for each entry, in an order that is not promised, so it should be pure.
 */
export const extend = <N, A, B>(change: (zipper: Zipper<N, A>) => B) => {
  const changeAt = ({ zipper }: Stop<N, A>) => change(zipper);
  return rebuild(changeAt);
};

/**
 * Changes the value of every entry, one at a time. It is `extend` for a
 * function that looks at nothing but the value.
 */
export const map =
  <A, B>(change: (value: A) => B) =>
  <N>(zipper: Zipper<N, A>): Zipper<N, B> => {
    const changeHere = (here: Zipper<N, A>) => change(extract(here));
    return pipe(zipper, extend(changeHere));
  };
