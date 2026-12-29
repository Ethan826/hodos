import assert from "node:assert/strict";
import { test } from "node:test";
import { Array as EffectArray, Option as EffectOption } from "effect";
import { pipe } from "../../src/domain/flow.ts";
import { last } from "../../src/domain/list.ts";
import { getOrElse, none, some } from "../../src/domain/option.ts";

await test("getOrElse gives the value, or the fallback, as Effect does", () => {
  let calls = 0;
  const fallback = () => {
    calls += 1;
    return "fallback";
  };
  for (const value of [0, undefined, null, "", [1]]) {
    const expected = EffectOption.getOrElse(EffectOption.some(value), fallback);
    assert.equal(pipe(some(value), getOrElse(fallback)), expected);
  }
  assert.equal(calls, 0);
  assert.equal(pipe(none(), getOrElse(fallback)), "fallback");
  assert.equal(calls, 1);
});

await test("last gives the last item, whatever it is, as Effect does", () => {
  const lists: ReadonlyArray<ReadonlyArray<unknown>> = [
    [1],
    [1, 2],
    [1, undefined],
    [1, null],
    [[1], [2]],
  ];
  for (const list of lists) {
    const expected = EffectOption.getOrThrow(EffectArray.last(list));
    assert.deepEqual(last(list), some(expected));
  }
  assert.ok(EffectOption.isNone(EffectArray.last([])));
  assert.deepEqual(last([]), none());
});
