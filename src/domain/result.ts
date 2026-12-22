import type { TaggedUnion } from "./tagged.ts"

/**
 * A success or a typed failure. The tags, the field names and the functions
 * below are those of Effect 4's `Result`.
 */
export type Result<A, E> = TaggedUnion<{
  Success: { success: A }
  Failure: { failure: E }
}>

/** The failed form of a result. */
type Failure<E> = Extract<Result<never, E>, { readonly _tag: "Failure" }>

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

/**
 * Succeeds with a value that is present. If it is `null` or `undefined`, it
 * fails with what `onNullish` makes.
 */
export const fromNullishOr = <A, E>(
  value: A,
  onNullish: () => E,
): Result<NonNullable<A>, E> =>
  value === null || value === undefined ? fail(onNullish()) : succeed(value)

/** Swaps success and failure. */
export const flip = <A, E>(result: Result<A, E>): Result<E, A> => {
  switch (result._tag) {
    case "Success":
      return fail(result.success)
    case "Failure":
      return succeed(result.failure)
  }
}

/** Changes the value of a success and leaves a failure as it is. */
export const map = <A, B, E>(
  result: Result<A, E>,
  change: (success: A) => B,
): Result<B, E> => {
  switch (result._tag) {
    case "Success":
      return succeed(change(result.success))
    case "Failure":
      return result
  }
}

/** Changes the reason of a failure and leaves a success as it is. */
export const mapError = <A, E, F>(
  result: Result<A, E>,
  change: (failure: E) => F,
): Result<A, F> => flip(map(flip(result), change))

/** The values of all the results, in order, or the first failure. */
export const all = <A, E>(
  results: ReadonlyArray<Result<A, E>>,
): Result<ReadonlyArray<A>, E> =>
  results.find(isFailure) ?? succeed(results.flatMap(successIn))

const isFailure = <A, E>(result: Result<A, E>): result is Failure<E> =>
  "failure" in result

/** The value of a success, or nothing for a failure. */
const successIn = <A, E>(result: Result<A, E>): ReadonlyArray<A> => {
  switch (result._tag) {
    case "Success":
      return [result.success]
    case "Failure":
      return []
  }
}
