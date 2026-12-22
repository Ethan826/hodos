/**
 * Joins two functions into one that runs `first` and then `second`. It is
 * the two-step form of Effect 4's `flow`.
 */
export const flow = <A extends ReadonlyArray<unknown>, B, C>(
  first: (...input: A) => B,
  second: (middle: B) => C,
): ((...input: A) => C) => (...input) => second(first(...input))
