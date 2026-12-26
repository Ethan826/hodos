/** An object that `{}` makes, or one with no prototype. */
export type PlainObject = Readonly<Record<string, unknown>>;

/**
 * Whether a value is a plain object. An instance of a class is not one, since
 * its getters and inherited names would be missed. Neither is an object whose
 * prototype has names of its own.
 */
export const isPlainObject = (value: unknown): value is PlainObject => {
  if (typeof value !== "object" || value === null) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === null || prototype === Object.prototype;
};

/** Every name of an object's own, symbols and hidden names included. */
export const ownNames = (value: object): ReadonlyArray<string | symbol> => [
  ...Object.getOwnPropertyNames(value),
  ...Object.getOwnPropertySymbols(value),
];
