import type { Applicative } from "fp-ts/lib/Applicative.js";
import type { Comonad2 } from "fp-ts/lib/Comonad.js";
import type { Foldable2 } from "fp-ts/lib/Foldable.js";
import type { Traversable2, Traverse2 } from "fp-ts/lib/Traversable.js";
import type { HKT } from "fp-ts/HKT.js";
import { identity } from "../../../domain/flow.ts";
import type { Zipper } from "../../../domain/zipper.ts";
import { extend, map, traversalOrThrow } from "../../zipper/changing.ts";
import { extract } from "../../zipper/reading.ts";
import { sequence, traverse } from "./traversing.ts";

// A function of fp-ts such as `traverse(F)` finds the type of an instance by
// its name in one global list. This is the only file of the library that adds
// to it. A program gets the addition only if it imports this entry.

/** The name of `Zipper` in the list of fp-ts. */
export const URI = "hodos-path/Zipper";
/** The type of that name. */
export type URI = typeof URI;

declare module "fp-ts/HKT.js" {
  interface URItoKind2<E, A> {
    /** The first parameter is the type of the names, such as a segment. */
    readonly [URI]: Zipper<E, A>;
  }
}

const mapFirst: Comonad2<URI>["map"] = (focused, change) =>
  map(focused, change);

/**
 * `Zipper` as a comonad of fp-ts, for its functions that take any comonad. The
 * list of fp-ts has no place for a way, so a zipper over routes loses it here.
 * `extend`, `map`, and `extract` of this entry keep it.
 */
export const Comonad: Comonad2<URI> = {
  URI,
  map: mapFirst,
  extend: (focused, change) => extend(focused, change),
  extract,
};

/** The functions of `Foldable`, which `Traversable` has too. */
const reduceFrom: Foldable2<URI>["reduce"] = (focused, start, add) => {
  const addNext = (sum: typeof start, value: Parameters<typeof add>[1]) =>
    add(sum, value);
  return valuesOf(focused).reduce(addNext, start);
};
const reduceFromEnd: Foldable2<URI>["reduceRight"] = (focused, start, add) => {
  const addBefore = (sum: typeof start, value: Parameters<typeof add>[0]) =>
    add(value, sum);
  return valuesOf(focused).reduceRight(addBefore, start);
};
const foldInto: Foldable2<URI>["foldMap"] = monoid => (focused, change) => {
  const values = valuesOf(focused);
  const join = (sum: typeof monoid.empty, value: (typeof values)[number]) =>
    monoid.concat(sum, change(value));
  return values.reduce(join, monoid.empty);
};

/**
 * `Zipper` as a foldable of fp-ts. It takes the values of the whole tree in
 * the order of an indented list, from the top, wherever the focus is.
 */
export const Foldable: Foldable2<URI> = {
  URI,
  reduce: reduceFrom,
  reduceRight: reduceFromEnd,
  foldMap: foldInto,
};

/** Runs steps over a zipper that comes first, as the instances have it. */
const traverseFirst: Traverse2<URI> = <F>(applicative: Applicative<F>) => {
  const run: Run<F> = traverse(applicative);
  return <N, A, B>(focused: Zipper<N, A>, step: (value: A) => HKT<F, B>) => {
    const collect = run(step);
    return collect(focused);
  };
};

/** `traverse` for a context of which only its type constructor is known. */
type Run<F> = <A, B>(
  step: (value: A) => HKT<F, B>,
) => <N>(focused: Zipper<N, A>) => HKT<F, Zipper<N, B>>;

/** `Zipper` as a traversable of fp-ts. It loses a way as `Comonad` does. */
export const Traversable: Traversable2<URI> = {
  URI,
  map: mapFirst,
  reduce: reduceFrom,
  reduceRight: reduceFromEnd,
  foldMap: foldInto,
  traverse: traverseFirst,
  sequence,
};

const valuesOf = <N, A>(focused: Zipper<N, A>): ReadonlyArray<A> => {
  const { values } = traversalOrThrow(focused, identity<A>);
  return values;
};
