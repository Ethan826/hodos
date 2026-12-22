import type { TaggedUnion } from "./tagged.ts"

/**
 * A success or a typed failure. The tags and field names are those of
 * Effect 4's `Result`.
 */
export type Result<A, E> = TaggedUnion<{
  Success: { success: A }
  Failure: { failure: E }
}>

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
