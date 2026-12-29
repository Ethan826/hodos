/**
 * The key of the method that `console.log` calls in Node and Bun to ask a value
 * how to show it. `Symbol.for` looks up the same key that the runtime uses,
 * so this needs no import from Node.
 * @see https://nodejs.org/api/util.html#utilinspectcustom
 * @see https://bun.com/docs/runtime/utils#bun-inspect-custom
 */
const show: unique symbol = Symbol.for("nodejs.util.inspect.custom");

/** The prototype of an opaque value, with the one method that shows it. */
export interface Shown {
  readonly [show]: () => unknown;
}

/**
 * Makes the prototype that all paths, or all names, share. It is one object,
 * so two equal paths have the same prototype, and tools such as
 * `assert.deepStrictEqual` still find them equal. `describe` gives a plain
 * object to print. It gets any value, because a program can call the method
 * on something else.
 */
export const shownBy = (describe: (value: unknown) => unknown): Shown =>
  Object.freeze({
    [show](this: unknown) {
      return describe(this);
    },
  });
