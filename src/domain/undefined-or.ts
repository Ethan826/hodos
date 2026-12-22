/**
 * Changes a value that is present and leaves `undefined` as it is. It is the
 * `map` of Effect 4's `UndefinedOr`.
 */
export const map = <A, B>(
  value: A | undefined,
  change: (present: A) => B,
): B | undefined => value === undefined ? undefined : change(value)
