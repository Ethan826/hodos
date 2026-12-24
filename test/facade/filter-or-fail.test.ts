import assert from "node:assert/strict";
import { test } from "node:test";
import * as EffectResult from "effect/Result";
import type { Result } from "../../src/domain/result.ts";
import { fail, filterOrFail, succeed } from "../../src/domain/result.ts";

await test("filterOrFail preserves both errors and passes the refused value", () => {
  const ours: ReadonlyArray<Result<number, number>> = [
    succeed(1),
    succeed(0),
    fail(17),
  ];
  const theirs = [
    EffectResult.succeed(1),
    EffectResult.succeed(0),
    EffectResult.fail(17),
  ];
  const localCalls: Array<number> = [];
  const effectCalls: Array<number> = [];
  const localPredicates: Array<number> = [];
  const effectPredicates: Array<number> = [];
  const positive = (value: number) => {
    localPredicates.push(value);
    return value > 0;
  };
  const effectPositive = (value: number) => {
    effectPredicates.push(value);
    return value > 0;
  };
  const localError = (value: number) => {
    localCalls.push(value);
    return String(value);
  };
  const effectError = (value: number) => {
    effectCalls.push(value);
    return String(value);
  };
  const local = filterOrFail(positive, localError);
  const effect = EffectResult.filterOrFail<number, string>(
    effectPositive,
    effectError,
  );
  const observe = (
    result:
      | Result<number, number | string>
      | EffectResult.Result<number, number | string>,
  ) =>
    "success" in result
      ? { success: result.success }
      : { failure: result.failure };
  assert.deepEqual(
    ours.map(local).map(observe),
    theirs.map(effect).map(observe),
  );
  assert.deepEqual(localCalls, effectCalls);
  assert.deepEqual(localCalls, [0]);
  assert.deepEqual(localPredicates, effectPredicates);
  assert.deepEqual(localPredicates, [1, 0]);
});
