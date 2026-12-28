/** An object that `{}` makes, or one with no prototype. */
export type PlainObject = Readonly<Record<string, unknown>>;

/**
 * Accepts a value whose prototype is this frame's `Object.prototype` or
 * null. Class instances can hold getters on their prototype, whose values
 * would be missed when reading own properties. Objects from another frame
 * have a different `Object.prototype` and are refused too.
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
