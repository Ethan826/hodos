import assert from "node:assert/strict";
import { test } from "node:test";
import { fail, succeed } from "../../src/domain/result.ts";
import {
  checkApplicative,
  checkConcurrency,
} from "../../src/domain/zipper-kind.ts";

await test("a limit of calls is a whole number from 1, or Infinity", () => {
  for (const limit of [1, 2, 1000, Number.MAX_SAFE_INTEGER, Infinity])
    assert.deepEqual(checkConcurrency(limit), succeed(limit));
  for (const limit of [0, -1, 1.5, Number.NaN, -Infinity, 2 ** 53])
    assert.deepEqual(
      checkConcurrency(limit),
      fail({ _tag: "InvalidConcurrency" }),
    );
});

await test("an applicative has the functions map, ap, and of", () => {
  const call = () => 1;
  const whole = { map: call, ap: call, of: call };
  assert.deepEqual(checkApplicative(whole), succeed(whole));
  for (const key of ["map", "ap", "of"])
    assert.deepEqual(
      checkApplicative({ ...whole, [key]: 1 }),
      fail({ _tag: "NotAnApplicative" }),
    );
  for (const other of [undefined, null, 1, {}, call, { map: call, ap: call }])
    assert.deepEqual(
      checkApplicative(other),
      fail({ _tag: "NotAnApplicative" }),
    );
});
