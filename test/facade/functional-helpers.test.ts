import assert from "node:assert/strict"
import { test } from "node:test"
import * as Functions from "effect/Function"
import * as Options from "effect/Option"
import * as Results from "effect/Result"
import { apply, pipe } from "../../src/domain/flow.ts"
import { flatten, none, some } from "../../src/domain/option.ts"
import { liftPredicate } from "../../src/domain/result.ts"
import { optionMonad } from "../../src/domain/option-instances.ts"
import { resultMonad } from "../../src/domain/result-instances.ts"
import { fail, succeed } from "../../src/domain/result.ts"

await test("pipe and apply agree with Effect", () => {
  const increment = (value: number) => value + 1
  const label = (value: number) => String(value)
  const surround = (value: string) => "[" + value + "]"
  const length = (value: string) => value.length
  assert.equal(apply(2)(increment), Functions.apply(2)(increment))
  assert.equal(pipe(2, increment), Functions.pipe(2, increment))
  assert.equal(pipe(2, increment, label), Functions.pipe(2, increment, label))
  assert.equal(pipe(2, increment, label, surround),
    Functions.pipe(2, increment, label, surround))
  assert.equal(pipe(2, increment, label, surround, length),
    Functions.pipe(2, increment, label, surround, length))
})

await test("flatten agrees with Effect on both layers of absence", () => {
  const present = flatten(some(some(2)))
  const expected = Options.flatten(Options.some(Options.some(2)))
  assert.equal("value" in present && present.value,
    Options.getOrThrow(expected))
  assert.equal("value" in flatten(some(none())),
    Options.isSome(Options.flatten(Options.some(Options.none()))))
  assert.equal("value" in flatten(none()),
    Options.isSome(Options.flatten(Options.none())))
})

await test("Result liftPredicate agrees with Effect", () => {
  const positive = (value: number) => value > 0
  const reason = (value: number) => String(value)
  for (const value of [0, 2]) {
    const actual = liftPredicate(positive, reason)(value)
    const expected = Results.liftPredicate(positive, reason)(value)
    assert.deepEqual("success" in actual ? [actual.success] : [actual.failure],
      "success" in expected ? [expected.success] : [expected.failure])
    assert.equal("success" in actual, "success" in expected)
  }
})

await test("pipe and apply call every step once in order", () => {
  const calls: Array<string> = []
  const first = (value: number) => {
    calls.push("first")
    return value + 1
  }
  const second = (value: number) => {
    calls.push("second")
    return value * 2
  }
  const third = (value: number) => {
    calls.push("third")
    return String(value)
  }
  const fourth = (value: string) => {
    calls.push("fourth")
    return "[" + value + "]"
  }
  assert.equal(pipe(2, first, second, third, fourth), "[6]")
  assert.equal(pipe(2, first, second, third), "6")
  assert.equal(pipe(2, first, second), 6)
  assert.equal(pipe(2, first), 3)
  assert.equal(apply(2)(first), 3)
  assert.deepEqual(calls, ["first", "second", "third", "fourth",
    "first", "second", "third", "first", "second", "first", "first"])
})

await test("derived ap agrees with Effect's map and flatMap", () => {
  const increment = (value: number) => value + 1
  for (const hasArgument of [true, false]) {
    for (const hasFunction of [true, false]) {
      const argument = hasArgument ? succeed(2) : fail("arg")
      const change = hasFunction ? succeed(increment) : fail("fn")
      const theirs = hasArgument ? Results.succeed(2) : Results.fail("arg")
      const theirChange = hasFunction
        ? Results.succeed(increment) : Results.fail("fn")
      const transform = (fn: typeof increment) => Results.map(theirs, fn)
      const expected = Results.flatMap(theirChange, transform)
      const actual = resultMonad.ap(argument)(change)
      assert.equal("success" in actual, "success" in expected)
      assert.deepEqual("success" in actual ? actual.success : actual.failure,
        "success" in expected ? expected.success : expected.failure)
      const optional = hasArgument ? some(2) : none()
      const optionalChange = hasFunction ? some(increment) : none()
      const theirOptional = hasArgument ? Options.some(2) : Options.none()
      const theirOptionalChange = hasFunction
        ? Options.some(increment) : Options.none()
      const transformOption = (fn: typeof increment) =>
        Options.map(theirOptional, fn)
      const expectedOption =
        Options.flatMap(theirOptionalChange, transformOption)
      const actualOption = optionMonad.ap(optional)(optionalChange)
      assert.deepEqual("value" in actualOption ? [actualOption.value] : [],
        Options.toArray(expectedOption))
    }
  }
})
