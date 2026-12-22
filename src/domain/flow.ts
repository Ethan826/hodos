/**
 * Joins two functions into one that runs `first` and then `second`. It is
 * the two-step form of Effect 4's `flow` for functions that use no receiver.
 * It does not forward `this` to `first` (P03b ruling 14).
 */
export const flow = <A extends ReadonlyArray<unknown>, B, C>(
  first: (...input: A) => B,
  second: (middle: B) => C,
): ((...input: A) => C) => (...input) => second(first(...input))
