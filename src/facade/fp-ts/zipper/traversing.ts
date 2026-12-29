import type { Given, Waiting } from "../../../domain/route-zipper.ts";
import type {
  Applicative,
  Applicative1,
  Applicative2,
  Applicative2C,
  Applicative3,
  Applicative3C,
  Applicative4,
} from "fp-ts/lib/Applicative.js";
import type {
  HKT,
  Kind,
  Kind2,
  Kind3,
  Kind4,
  URIS,
  URIS2,
  URIS3,
  URIS4,
} from "fp-ts/HKT.js";
import { flow, identity } from "../../../domain/flow.ts";
import { traverseList } from "../../../domain/traverse-list.ts";
import type * as core from "../../../domain/type-classes.ts";
import type { TypeLambda } from "../../../domain/type-lambda.ts";
import { checkApplicative } from "../../../domain/zipper-kind.ts";
import { applicativeFailure } from "../../../format/public-zipper-failure.ts";
import { valueOrThrow } from "../../throwing.ts";
import { traversalOrThrow } from "../../zipper/changing.ts";

/**
 * `traverse` for a context of fp-ts with three or four type parameters. The
 * forms are those of `Traverse2` in fp-ts, with the zipper last.
 */
export interface TraverseMany {
  <F extends URIS4>(
    applicative: Applicative4<F>,
  ): <A, S, R, E, B>(
    step: (value: A) => Kind4<F, S, R, E, B>,
  ) => <N, W>(focused: Waiting<N, A, W>) => Kind4<F, S, R, E, Given<N, B, W>>;
  <F extends URIS3>(
    applicative: Applicative3<F>,
  ): <A, R, E, B>(
    step: (value: A) => Kind3<F, R, E, B>,
  ) => <N, W>(focused: Waiting<N, A, W>) => Kind3<F, R, E, Given<N, B, W>>;
  <F extends URIS3, E>(
    applicative: Applicative3C<F, E>,
  ): <A, R, B>(
    step: (value: A) => Kind3<F, R, E, B>,
  ) => <N, W>(focused: Waiting<N, A, W>) => Kind3<F, R, E, Given<N, B, W>>;
}

/** `traverse` for a context with two type parameters or fewer. */
export interface TraverseFew {
  <F extends URIS2>(
    applicative: Applicative2<F>,
  ): <A, E, B>(
    step: (value: A) => Kind2<F, E, B>,
  ) => <N, W>(focused: Waiting<N, A, W>) => Kind2<F, E, Given<N, B, W>>;
  <F extends URIS2, E>(
    applicative: Applicative2C<F, E>,
  ): <A, B>(
    step: (value: A) => Kind2<F, E, B>,
  ) => <N, W>(focused: Waiting<N, A, W>) => Kind2<F, E, Given<N, B, W>>;
  <F extends URIS>(
    applicative: Applicative1<F>,
  ): <A, B>(
    step: (value: A) => Kind<F, B>,
  ) => <N, W>(focused: Waiting<N, A, W>) => Kind<F, Given<N, B, W>>;
  <F>(
    applicative: Applicative<F>,
  ): <A, B>(
    step: (value: A) => HKT<F, B>,
  ) => <N, W>(focused: Waiting<N, A, W>) => HKT<F, Given<N, B, W>>;
}

/** TypeScript takes the first form that fits, so those with more come first. */
type Traverse = TraverseMany & TraverseFew;

/** `sequence` for a context with three or four type parameters. */
export interface SequenceMany {
  <F extends URIS4>(
    applicative: Applicative4<F>,
  ): <N, S, R, E, B, W>(
    focused: Waiting<N, Kind4<F, S, R, E, B>, W>,
  ) => Kind4<F, S, R, E, Given<N, B, W>>;
  <F extends URIS3>(
    applicative: Applicative3<F>,
  ): <N, R, E, B, W>(
    focused: Waiting<N, Kind3<F, R, E, B>, W>,
  ) => Kind3<F, R, E, Given<N, B, W>>;
  <F extends URIS3, E>(
    applicative: Applicative3C<F, E>,
  ): <N, R, B, W>(
    focused: Waiting<N, Kind3<F, R, E, B>, W>,
  ) => Kind3<F, R, E, Given<N, B, W>>;
}

/** `sequence` for a context with two type parameters or fewer. */
export interface SequenceFew {
  <F extends URIS2>(
    applicative: Applicative2<F>,
  ): <N, E, B, W>(
    focused: Waiting<N, Kind2<F, E, B>, W>,
  ) => Kind2<F, E, Given<N, B, W>>;
  <F extends URIS2, E>(
    applicative: Applicative2C<F, E>,
  ): <N, B, W>(
    focused: Waiting<N, Kind2<F, E, B>, W>,
  ) => Kind2<F, E, Given<N, B, W>>;
  <F extends URIS>(
    applicative: Applicative1<F>,
  ): <N, B, W>(focused: Waiting<N, Kind<F, B>, W>) => Kind<F, Given<N, B, W>>;
  <F>(
    applicative: Applicative<F>,
  ): <N, B, W>(focused: Waiting<N, HKT<F, B>, W>) => HKT<F, Given<N, B, W>>;
}

type Sequence = SequenceMany & SequenceFew;

/** A context of fp-ts, in the form that the core knows. */
interface HktLambda<F> extends TypeLambda {
  readonly type: HKT<F, this["Value"]>;
}

/** Puts the context last, as the functions of the core have it. */
const toCore = <F>({
  map,
  ap,
  of,
}: Applicative<F>): core.Applicative<HktLambda<F>> => ({
  of,
  map: change => context => map(context, change),
  ap: argument => change => ap(change, argument),
});

/** Requires the three functions that `toCore` uses. */
const requireApplicative = /* @__PURE__ */ flow(
  checkApplicative,
  /* @__PURE__ */ valueOrThrow(applicativeFailure),
);

/**
 * Runs a step for the value of every entry of the whole tree, and collects
 * what the steps give in a zipper with the same names, order, and focus. The
 * order is that of an indented list, from the top: an entry, then the entries
 * below it. It does not depend on the focus.
 *
 * As in fp-ts, the first argument says how the steps are put together.
 * `TaskEither.ApplicativePar` starts all of them at once, in no promised
 * order, and with
 * `TaskEither.ApplicativeSeq` one runs after the other, and none after a
 * failure. `step` itself is called for every entry at once. For a task that
 * starts nothing. Do not read a file in `step` for an `Either`, because it
 * would also be read after a failure.
 *
 * @example
 * ```ts
 * const load = traverse(TE.ApplicativeSeq)(readContents);
 * const loaded = load(zipper(files));
 * ```
 */
export const traverse: Traverse = <F>(given: Applicative<F>) => {
  const applicative = requireApplicative(given);
  const overList = traverseList(toCore(applicative));
  return <A, B>(step: (value: A) => HKT<F, B>) =>
    <N, W>(focused: Waiting<N, A, W>): HKT<F, Given<N, B, W>> => {
      const traversal = traversalOrThrow<N, A, HKT<F, B>, W>(focused, step);
      const collect = overList<unknown, A, B>(traversal.step);
      return applicative.map(collect(traversal.values), traversal.put<B>);
    };
};

/**
 * Turns a tree of contexts into one context with a tree. It is `traverse`
 * with a step that changes nothing. A task is a description, so none of them
 * has started yet, and the applicative still says whether they run at once.
 */
export const sequence: Sequence = <F>(applicative: Applicative<F>) => {
  const run: TraverseAny<F> = traverse(applicative);
  return <N, B, W>(
    focused: Waiting<N, HKT<F, B>, W>,
  ): HKT<F, Given<N, B, W>> => {
    const collect = run<HKT<F, B>, B>(identity);
    return collect<N, W>(focused);
  };
};

/** `traverse` for a context of which only its type constructor is known. */
type TraverseAny<F> = <A, B>(
  step: (value: A) => HKT<F, B>,
) => <N, W>(focused: Waiting<N, A, W>) => HKT<F, Given<N, B, W>>;
