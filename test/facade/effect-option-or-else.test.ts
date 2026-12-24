import assert from "node:assert/strict"
import { test } from "node:test"
import * as EffectOption from "effect/Option"
import { pipe } from "../../src/domain/flow.ts"
import type { Option } from "../../src/domain/option.ts"
import { none, orElse, some } from "../../src/domain/option.ts"

const valueOf = <A>(option: Option<A> | EffectOption.Option<A>) =>
  "value" in option ? option.value : undefined

await test("Option.orElse agrees with Effect and only falls back on None",
  () => {
    for (const hasFirst of [false, true]) {
      for (const hasFallback of [false, true]) {
        const first = hasFirst ? some(0) : none()
        const fallback = hasFallback ? some("second") : none()
        const effectFirst = hasFirst
          ? EffectOption.some(0) : EffectOption.none()
        const effectFallback = () =>
          hasFallback ? EffectOption.some("second") : EffectOption.none()
        let calls = 0
        const readFallback = () => {
          calls += 1
          return fallback
        }

        const actual: Option<number | string> =
          pipe(first, orElse(readFallback))
        const expected = EffectOption.orElse(effectFirst, effectFallback)
        assert.equal(valueOf(actual), valueOf(expected))
        assert.equal(actual, hasFirst ? first : fallback)
        assert.equal(calls, hasFirst ? 0 : 1)
      }
    }
  })
