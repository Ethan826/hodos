import { flow } from "./flow.ts"
import type { Option } from "./option.ts"
import * as Options from "./option.ts"
import type { TaggedUnion } from "./tagged.ts"

/**
 * A `Success` with a `success` value or a `Failure` with a `failure` reason.
 * The `_tag` discriminates the two forms, as in Effect 4's `Result`.
 */
export type Result<A, E> = TaggedUnion<{
  Success: { success: A }
  Failure: { failure: E }
}>

/** The successful form of a result. */
type Success<A> = Extract<Result<A, never>, { readonly _tag: "Success" }>

/** What to make of a success and of a failure. */
interface Cases<A, E, B, C> {
  readonly onSuccess: (success: A) => B
  readonly onFailure: (failure: E) => C
}

/** A result that succeeded with a value. */
export const succeed = <A>(success: A): Result<A, never> => ({
  _tag: "Success",
  success,
})

/** A result that failed for a reason. */
export const fail = <E>(failure: E): Result<never, E> => ({
  _tag: "Failure",
  failure,
})

/** Makes one value from either form of a result. */
export const match =
  <A, E, B, C>({ onSuccess, onFailure }: Cases<A, E, B, C>) =>
  (result: Result<A, E>): B | C => {
    switch (result._tag) {
      case "Success":
        return onSuccess(result.success)
      case "Failure":
        return onFailure(result.failure)
    }
  }

/** Succeeds with a present value, or fails with what `onNone` makes. */
export const fromOption =
  <E>(onNone: () => E) =>
  <A>(option: Option<A>): Result<A, E> =>
    Options.match({ onNone: flow(onNone, fail), onSome: succeed<A> })(option)

/** Changes a success and keeps the possible errors of both steps. */
export const flatMap =
  <A, B, E>(change: (success: A) => Result<B, E>) =>
  <F>(result: Result<A, F>): Result<B, E | F> =>
    match({ onSuccess: change, onFailure: fail<F> })(result)

/** Changes the value of a success and leaves a failure as it is. */
export const map =
  <A, B>(change: (success: A) => B) =>
  <E>(result: Result<A, E>): Result<B, E> =>
    match({ onSuccess: flow(change, succeed), onFailure: fail<E> })(result)

/** Changes the reason of a failure and leaves a success as it is. */
export const mapError =
  <E, F>(change: (failure: E) => F) =>
  <A>(result: Result<A, E>): Result<A, F> =>
    match({ onSuccess: succeed<A>, onFailure: flow(change, fail) })(result)

/** Refuses a success that fails a predicate, keeping either error type. */
export const filterOrFail =
  <A, E>(predicate: (value: A) => boolean, orFailWith: (value: A) => E) =>
  <F>(result: Result<A, F>): Result<A, E | F> => {
    const checkSuccess = (value: Success<A>): Result<A, E> =>
      predicate(value.success) ? value : fail(orFailWith(value.success))
    switch (result._tag) {
      case "Failure": return result
      case "Success": return checkSuccess(result)
    }
  }

/** Swaps success and failure. */
export const flip = <A, E>(result: Result<A, E>): Result<E, A> =>
  match({ onSuccess: fail<A>, onFailure: succeed<E> })(result)

/** The reason of a failure, if the result is one. */
export const getFailure = <A, E>(result: Result<A, E>): Option<E> =>
  match<A, E, Option<never>, Option<E>>({
    onSuccess: Options.none,
    onFailure: Options.some,
  })(result)

/**
 * The values of all the results, in order, or the first failure. It is the
 * `traverse` of the applicative, using linear array operations without
 * copying the list for each value.
 */
export const all = <A, E>(
  results: ReadonlyArray<Result<A, E>>,
): Result<ReadonlyArray<A>, E> => {
  const successes = () => results.filter(isSuccess).map(successOf)
  const firstFailure = Options.firstSomeOf(results.map(getFailure))
  return flip(fromOption(successes)(firstFailure))
}

/** Whether a result is a success. */
const isSuccess = <A, E>(result: Result<A, E>): result is Success<A> =>
  "success" in result

/** The value of a result already known to be a success. */
const successOf = <A>({ success }: Success<A>): A => success
