/**
 * Joins two functions into one that runs `first` and then `second`. It is
 * the two-step form of Effect 4's `flow` for standalone functions, which
 * are called without a receiver (`this`).
 */
export const flow =
  <A extends ReadonlyArray<unknown>, B, C>(
    first: (...input: A) => B,
    second: (middle: B) => C,
  ): ((...input: A) => C) =>
  (...input) =>
    second(first(...input));

/** Returns its argument, as Effect's `identity` does. */
export const identity = <A>(value: A): A => value;

/**
 * Calls a function with the supplied argument. This lets the same text be
 * passed to each name rule using `rules.map(apply(text))`.
 */
export const apply =
  <A>(value: A) =>
  <B>(change: (value: A) => B): B =>
    change(value);

/**
 * Passes a value through one function.
 */
export function pipe<A, B>(value: A, first: (value: A) => B): B;
/**
 * Passes a value through two functions, in order.
 */
export function pipe<A, B, C>(
  value: A,
  first: (value: A) => B,
  second: (value: B) => C,
): C;
/**
 * Passes a value through three functions, in order.
 */
export function pipe<A, B, C, D>(
  value: A,
  first: (value: A) => B,
  second: (value: B) => C,
  third: (value: C) => D,
): D;
/**
 * Passes a value through four functions, in order.
 */
export function pipe<A, B, C, D, E>(
  value: A,
  first: (value: A) => B,
  second: (value: B) => C,
  third: (value: C) => D,
  fourth: (value: D) => E,
): E;
/**
 * Runs the supplied steps from left to right. Each step receives the result
 * of the previous one, so `pipe(2, increment, String)` gives `"3"` when
 * `increment` adds one.
 */
export function pipe(
  value: unknown,
  ...steps: ReadonlyArray<(value: unknown) => unknown>
): unknown {
  const runStep = (middle: unknown, step: (value: unknown) => unknown) =>
    step(middle);
  return steps.reduce(runStep, value);
}
