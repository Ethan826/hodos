import assert from "node:assert/strict";

/** Calls a function with arguments that its types refuse. */
export const untyped = (
  call: object,
  ...input: ReadonlyArray<unknown>
): unknown => {
  assert.ok(typeof call === "function");
  return Reflect.apply(call, undefined, input);
};
