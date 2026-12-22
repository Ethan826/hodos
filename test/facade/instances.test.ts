import assert from "node:assert/strict"
import { test } from "node:test"
import type { Option } from "../../src/domain/option.ts"
import { none, some } from "../../src/domain/option.ts"
import { firstSome, optionMonad } from "../../src/domain/option-instances.ts"
import type { PathLambda } from "../../src/domain/path-instances.ts"
import {
  directoryAction, directoryMonoid, pathCategory,
} from "../../src/domain/path-instances.ts"
import type { Result } from "../../src/domain/result.ts"
import { all, fail, succeed } from "../../src/domain/result.ts"
import { resultMonad } from "../../src/domain/result-instances.ts"
import type {
  AnyPath, DirectoryEndpoint, FileEndpoint, RootedConstructors, Target,
} from "../../src/facade/index.ts"
import { append, posix, url } from "../../src/facade/index.ts"
import {
  name, names, onDrive, onShare, partsOf, textsOf,
} from "./fixtures.ts"
import {
  checkAction, checkCategory, checkMonad, checkMonoid,
} from "./laws.ts"

const results: ReadonlyArray<Result<number, string>> = [
  succeed(0), succeed(1), succeed(2), fail("x"), fail("y"),
]
const options: ReadonlyArray<Option<number>> = [
  none(), some(0), some(1), some(2),
]

await test("Option obeys the functor, applicative and monad laws", () => {
  checkMonad(optionMonad, options)
})

await test("Result obeys the functor, applicative and monad laws", () => {
  checkMonad(resultMonad, results)
})

await test("the first present value is a monoid", () => {
  const read = (option: Option<number>) =>
    "value" in option ? [option.value] : []
  const join = (first: Array<number>, second: Array<number>) =>
    first.length > 0 ? first : second
  checkMonoid(firstSome<number>(), options, read, join)
})

await test("all agrees with a traverse by the applicative of Result", () => {
  const { ap, map, of } = resultMonad
  const add = (list: ReadonlyArray<number>) => (value: number) =>
    [...list, value]
  const step = (
    list: Result<ReadonlyArray<number>, string>,
    value: Result<number, string>,
  ) => ap(value)(map(add)(list))
  const start: Result<ReadonlyArray<number>, string> = of([])
  for (const first of results) {
    for (const second of results) {
      for (const list of [[], [first], [first, second]]) {
        assert.deepEqual(all(list), list.reduce(step, start))
      }
    }
  }
})

const suite = async <T extends Target>(
  label: string, constructors: RootedConstructors<T>,
) => {
  const words = [[], ["a"], ["b"], ["a", "b"], ["b", "a", "a"]]
  const directoryOf = (texts: ReadonlyArray<string>) =>
    constructors.directory(names(constructors, texts))
  const relative = words.map(directoryOf)
  const absoluteOf = (texts: ReadonlyArray<string>) =>
    append(constructors.root, directoryOf(texts))
  const absolute = words.map(absoluteOf)
  const fileIn = (texts: ReadonlyArray<string>) =>
    append(directoryOf(texts), constructors.file(name(constructors, "f")))
  const files = words.map(fileIn)
  const joinTexts = (first: Array<string>, second: Array<string>) =>
    [...first, ...second]
  const readParts = (path: AnyPath<T>) => partsOf(path)

  await test(label + " relative directories are a monoid", () => {
    checkMonoid(directoryMonoid(constructors.empty), relative, textsOf,
      joinTexts)
  })

  await test(label + " relative directories act on absolute ones", () => {
    const join = (
      parts: ReturnType<typeof readParts>, texts: Array<string>,
    ) => ({ ...parts, texts: [...parts.texts, ...texts] })
    checkAction(directoryAction(constructors.empty), absolute, relative,
      { subject: readParts, move: textsOf, join })
  })

  type Paths = PathLambda<T>
  type End = DirectoryEndpoint<T>
  await test(label + " paths are a category", () => {
    const category = pathCategory(constructors.empty)
    checkCategory<Paths, "rel", End, "abs", FileEndpoint<T>>(
      category, { before: absolute, between: relative, after: files },
      readParts)
    checkCategory<Paths, "rel", End, "rel", End>(
      category, { before: relative, between: relative, after: relative },
      readParts)
  })
}

await suite("posix", posix)
await suite("win32 drive", onDrive)
await suite("win32 share", onShare)
await suite("url", url)
