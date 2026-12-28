import assert from "node:assert/strict";

/** What a call gave back, or what it threw. */
type Outcome<A> = { readonly success: A } | { readonly failure: unknown };

/** Asserts normal return and makes the returned value available to a test. */
export const returns = <A>(call: () => A): A => {
  const outcomes: Array<{ readonly success: A }> = [];
  const run = () => {
    outcomes.push({ success: call() });
  };
  assert.doesNotThrow(run, "public function must return normally");
  const [outcome] = outcomes;
  assert.ok(outcome !== undefined);
  return outcome.success;
};

/**
 * Runs a platform function that may throw, such as `decodeURIComponent`, and
 * keeps its value or its error. `assert.throws` does the catching, because
 * tests use no `try` and only facade tests import Effect. It needs a throw
 * every time, so a call that returns is followed by a failure. The first
 * outcome is then the one that counts.
 */
export const attempt = <A>(call: () => A): Outcome<A> => {
  const outcomes: Array<Outcome<A>> = [];
  const run = () => {
    outcomes.push({ success: call() });
    assert.fail("the call returned");
  };
  const keepFailure = (failure: unknown) => {
    outcomes.push({ failure });
    return true;
  };
  assert.throws(run, keepFailure);
  const [outcome] = outcomes;
  assert.ok(outcome !== undefined);
  return outcome;
};

/** Calls a function with arguments that its types refuse. */
export const untyped = (
  call: object,
  ...input: ReadonlyArray<unknown>
): unknown => {
  assert.ok(typeof call === "function");
  return Reflect.apply(call, undefined, input);
};
