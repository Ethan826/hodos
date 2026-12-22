import assert from "node:assert/strict"
import { test } from "node:test"
import * as EffectResult from "effect/Result"
import * as EffectUndefinedOr from "effect/UndefinedOr"
import type { Result } from "../../src/domain/result.ts"
import {
  all, fail, flip, fromNullishOr, map, mapError, succeed,
} from "../../src/domain/result.ts"
import { map as mapDefined } from "../../src/domain/undefined-or.ts"

/** What a result of either library holds, in one comparable form. */
const contentsOf = <A, E>(
  result: Result<A, E> | EffectResult.Result<A, E>,
) => "success" in result
  ? { success: result.success } : { failure: result.failure }

const assertSame = <A, E, B, F>(
  actual: Result<A, E>, expected: EffectResult.Result<B, F>,
) => { assert.deepEqual(contentsOf(actual), contentsOf(expected)) }

/** A negative number stands for a failure, so each one can be told apart. */
const ours = (value: number) => value > 0 ? succeed(value) : fail(value)
const theirs = (value: number) => value > 0
  ? EffectResult.succeed(value) : EffectResult.fail(value)
const label = (value: number) => "changed " + String(value)

const listsUpTo = (length: number): ReadonlyArray<ReadonlyArray<number>> => {
  let level: ReadonlyArray<ReadonlyArray<number>> = [[]]
  const lists = [...level]
  for (let size = 1; size <= length; size += 1) {
    const extend = (list: ReadonlyArray<number>) => {
      const append = (value: number) => [...list, value]
      return [1, 2, -1, -2].map(append)
    }
    level = level.flatMap(extend)
    lists.push(...level)
  }
  return lists
}

await test("all collects successes or gives the first failure, as Effect does",
  () => {
    for (const list of listsUpTo(4)) {
      assertSame(all(list.map(ours)), EffectResult.all(list.map(theirs)))
    }
  })

await test("map, mapError and flip change the same side as Effect's", () => {
  for (const value of [1, -1]) {
    assertSame(map(ours(value), label),
      EffectResult.map(theirs(value), label))
    assertSame(mapError(ours(value), label),
      EffectResult.mapError(theirs(value), label))
    assertSame(flip(ours(value)), EffectResult.flip(theirs(value)))
  }
})

await test("fromNullishOr refuses what Effect's refuses", () => {
  const missing = () => "missing"
  for (const value of [0, "", false, Number.NaN, null, undefined, "a"]) {
    assertSame(fromNullishOr(value, missing),
      EffectResult.fromNullishOr(value, missing))
  }
})

await test("map of undefined-or agrees with Effect's",
  () => {
    for (const value of [0, 1, undefined]) {
      assert.equal(mapDefined(value, label),
        EffectUndefinedOr.map(value, label))
    }
  })
