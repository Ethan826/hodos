import assert from "node:assert/strict";

/**
 * Compares every item and reports the index of the first difference. This
 * keeps the failure output small even for lists of 200,000 items.
 */
export const assertSameItems = (
  actual: ReadonlyArray<unknown>,
  expected: ReadonlyArray<unknown>,
): void => {
  assert.equal(actual.length, expected.length, "another length");
  const index = actual.findIndex((item, at) => !Object.is(item, expected[at]));
  assert.equal(index, -1, `item ${String(index)} differs`);
};
