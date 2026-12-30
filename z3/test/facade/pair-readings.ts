import assert from "node:assert/strict";
import { Result as Attempt } from "effect";
import type { SafeResult } from "../../src/facade/index.ts";

/** What a text reader made, without the public result wrapping. */
export type Outcome =
  | { readonly refused: object }
  | {
      readonly names: ReadonlyArray<string>;
      readonly written: string;
    }
  | { readonly threw: string };

/** One public function and what it made of one text. */
export interface Reading {
  readonly reader: string;
  readonly outcome: Outcome;
}

/** Records unexpected exceptions as outcomes so a failure names its attack. */
const outcomeOf = (call: () => Outcome): Outcome => {
  const attempt = Attempt.try(call);
  return "success" in attempt
    ? attempt.success
    : { threw: String(attempt.failure) };
};

/** Both forms give the same admitted data or exactly the same failure. */
export const assertPair = (
  result: SafeResult<unknown, object>,
  throwing: () => unknown,
) => {
  if (result.success) {
    assert.deepEqual(result, { success: true, data: throwing() });
  } else {
    assert.deepEqual(result, { success: false, error: result.error });
    assert.throws(throwing, { name: "Error", cause: result.error });
    assert.throws(throwing, (error: unknown) => {
      assert.ok(typeof error === "object" && error !== null);
      assert.equal(Object.getPrototypeOf(error), Error.prototype);
      return true;
    });
  }
};

/** Runs and records the safe and throwing versions of one reader. */
export const readingPair = <Data, Failure extends object>(
  target: string,
  reader: string,
  safe: () => SafeResult<Data, Failure>,
  throwing: () => Data,
  observe: (result: SafeResult<Data, Failure>) => Outcome,
): ReadonlyArray<Reading> => {
  const attempt = Attempt.try(safe);
  const safeName =
    target + ".safe" + reader.charAt(0).toUpperCase() + reader.slice(1);
  const safeOutcome = (): Outcome =>
    "success" in attempt
      ? observe(attempt.success)
      : { threw: String(attempt.failure) };
  const throwingOutcome = (): Outcome => {
    if ("failure" in attempt) return { threw: String(attempt.failure) };
    assertPair(attempt.success, throwing);
    return observe(attempt.success);
  };
  return [
    { reader: safeName, outcome: outcomeOf(safeOutcome) },
    { reader: target + "." + reader, outcome: outcomeOf(throwingOutcome) },
  ];
};
