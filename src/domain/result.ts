import { flow, pipe } from "./flow.ts";
import type { NonEmpty } from "./list.ts";
import type { Option } from "./option.ts";
import * as Options from "./option.ts";
import type { TaggedUnion } from "./tagged.ts";

/**
 * A `Success` with a `success` value or a `Failure` with a `failure` reason.
 * The `_tag` discriminates the two forms, as in Effect 4's `Result`. The
 * functions below have Effect's names, and its definitions unless a comment
 * says otherwise. THIRD_PARTY_NOTICES.txt has Effect's license.
 *
 * They give Effect's answers for results made with `succeed` and `fail`.
 * Which object holds the answer can differ. For example, `flatMap` returns
 * the failure that it was given, and Effect makes an equal one.
 * @see https://github.com/Effect-TS/effect
 */
export type Result<A, E> = TaggedUnion<{
  Success: { success: A };
  Failure: { failure: E };
}>;

/** The successful form of a result. */
type Success<A> = Extract<Result<A, never>, { readonly _tag: "Success" }>;

/** What to make of a success and of a failure. */
interface Cases<A, E, B, C> {
  readonly onSuccess: (success: A) => B;
  readonly onFailure: (failure: E) => C;
}

/** A result that succeeded with a value. */
export const succeed = <A>(success: A): Result<A, never> => ({
  _tag: "Success",
  success,
});

/** A result that failed for a reason. */
export const fail = <E>(failure: E): Result<never, E> => ({
  _tag: "Failure",
  failure,
});

/** Makes one value from either form of a result. */
export const match =
  <A, E, B, C>({ onSuccess, onFailure }: Cases<A, E, B, C>) =>
  (result: Result<A, E>): B | C => {
    switch (result._tag) {
      case "Success":
        return onSuccess(result.success);
      case "Failure":
        return onFailure(result.failure);
    }
  };

/** Succeeds with a present value, or fails with what `onNone` makes. */
export const fromOption =
  <E>(onNone: () => E) =>
  <A>(option: Option<A>): Result<A, E> =>
    Options.isSome(option) ? succeed(option.value) : fail(onNone());

/**
 * Fails with the given fault, or calls `keep` for the success value. Effect
 * has no such function. It is `fromOption(keep)` and then `flip`, and has a
 * name because each check that looks for a fault ends with it.
 */
export const refuseFault =
  <A>(keep: () => A) =>
  <E>(fault: Option<E>): Result<A, E> =>
    Options.isSome(fault) ? fail(fault.value) : succeed(keep());

/**
 * Runs the next step on success. A failure skips it and comes out unchanged.
 */
export const flatMap =
  <A, B, E>(change: (success: A) => Result<B, E>) =>
  <F>(result: Result<A, F>): Result<B, E | F> =>
    isSuccess(result) ? change(result.success) : result;

/** Changes the value of a success and leaves a failure as it is. */
export const map =
  <A, B>(change: (success: A) => B) =>
  <E>(result: Result<A, E>): Result<B, E> =>
    isSuccess(result) ? succeed(change(result.success)) : result;

/** Changes the reason of a failure and leaves a success as it is. */
export const mapError =
  <E, F>(change: (failure: E) => F) =>
  <A>(result: Result<A, E>): Result<A, F> =>
    isSuccess(result) ? result : fail(change(result.failure));

/**
 * Runs the predicate once, returning the original value as a success when
 * it passes. Calls `orFailWith` only when the predicate returns false.
 */
export const liftPredicate =
  <A, E>(predicate: (value: A) => boolean, orFailWith: (value: A) => E) =>
  (value: A): Result<A, E> =>
    predicate(value) ? succeed(value) : fail(orFailWith(value));

/**
 * Checks the value of an existing success using the predicate. A previous
 * failure skips the check, and a new failure carries `orFailWith`'s reason.
 */
export const filterOrFail = /* @__PURE__ */ flow(liftPredicate, flatMap);

/** Swaps success and failure. */
export const flip = <A, E>(result: Result<A, E>): Result<E, A> =>
  isSuccess(result) ? fail(result.success) : succeed(result.failure);

/** The reason of a failure, if the result is one. */
export const getFailure = <A, E>(result: Result<A, E>): Option<E> =>
  isSuccess(result) ? Options.none() : Options.some(result.failure);

/**
 * Collects all successful values in order, or returns the first failure.
 * Effect adds each value to an array in a loop, and this project does not
 * change arrays in place. These array operations are linear too, so each
 * name is copied only a constant number of times when reading a path. They
 * look at every result, where Effect stops at the first failure.
 */
export const all = <A, E>(
  results: ReadonlyArray<Result<A, E>>,
): Result<ReadonlyArray<A>, E> => {
  const successes = () => results.filter(isSuccess).map(successOf);
  const firstFailure = Options.firstSomeOf(results.map(getFailure));
  return pipe(firstFailure, refuseFault(successes));
};

/**
 * Collects every value in order, or every failure in order. `all` gives the
 * first failure alone. That one is the head of the list here, so the type can
 * say that the list has at least one item.
 */
export const validateAll = <A, E>(
  results: ReadonlyArray<Result<A, E>>,
): Result<ReadonlyArray<A>, NonEmpty<E>> => {
  const everyFailure = (first: E): NonEmpty<E> => [
    first,
    ...failuresOf(results).slice(1),
  ];
  return pipe(all(results), mapError(everyFailure));
};

/** The reasons of the failed results, in order. */
const failuresOf = <A, E>(
  results: ReadonlyArray<Result<A, E>>,
): ReadonlyArray<E> =>
  results.map(getFailure).filter(Options.isSome).map(valueOf);

/** The value of an option that is known to have one. */
const valueOf = <A>({ value }: { readonly value: A }): A => value;

/**
 * Whether a result is a success. Effect compares the `_tag`. The lint keeps
 * `_tag` for `switch`, so this looks for the field that only `succeed` adds.
 */
const isSuccess = <A, E>(result: Result<A, E>): result is Success<A> =>
  "success" in result;

/** The value of a result already known to be a success. */
const successOf = <A>({ success }: Success<A>): A => success;
