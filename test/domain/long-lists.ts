import assert from "node:assert/strict";

/**
 * Compares items and reports only the index of the first difference.
 * `assert.deepEqual` prints every difference on failure. The memory used to
 * build that diff can grow quadratically in the list length. At 200,000
 * items it exhausted memory on machines running these tests.
 */
export const assertSameItems = (
  actual: ReadonlyArray<unknown>,
  expected: ReadonlyArray<unknown>,
): void => {
  assert.equal(actual.length, expected.length, "another length");
  const index = actual.findIndex((item, at) => !Object.is(item, expected[at]));
  assert.equal(index, -1, `item ${String(index)} differs`);
};
