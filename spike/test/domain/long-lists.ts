import assert from "node:assert/strict";

/**
 * Checks that two long lists have the same items, and shows only the first
 * difference. `assert.deepEqual` prints every difference when it fails. The
 * memory for that grows with the square of the length, and lists of 200,000
 * items stopped the machine that ran the test.
 */
export const assertSameItems = (
  actual: ReadonlyArray<unknown>,
  expected: ReadonlyArray<unknown>,
): void => {
  assert.equal(actual.length, expected.length, "another length");
  const index = actual.findIndex((item, at) => !Object.is(item, expected[at]));
  assert.equal(index, -1, `item ${String(index)} differs`);
};
