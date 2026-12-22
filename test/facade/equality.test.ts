import assert from "node:assert/strict"
import { test } from "node:test"
import {
  append, equals, posix, url, segmentsOf,
} from "../../src/facade/index.ts"
import type { AnyPath, Constructors, Target } from "../../src/facade/index.ts"
import { name, names, partsOf, textsOf } from "./fixtures.ts"

/**
 * Compares length and every expected text in order. A boolean comparison
 * avoids the quadratic memory cost of Node's array diff on long paths.
 */
const sameTexts = (
  actual: ReadonlyArray<string>, expected: ReadonlyArray<string>,
) => {
  const matches = (text: string, index: number) => text === actual[index]
  return actual.length === expected.length && expected.every(matches)
}

/** Compares the observable parts independently of the library's equality. */
const expectedEquality = <T extends Target>(
  left: AnyPath<T>, right: AnyPath<T>,
) => {
  const first = partsOf(left)
  const second = partsOf(right)
  const matches = (text: string, index: number) => text === second.texts[index]
  return first.target === second.target
    && first.anchor === second.anchor
    && first.endpoint === second.endpoint
    && first.texts.length === second.texts.length
    && first.texts.every(matches)
}

const suite = async <T extends Target>(
  label: string, constructors: Constructors<T>,
) => {
  const directory = (texts: ReadonlyArray<string>) =>
    constructors.directory(names(constructors, texts))

  await test(label + " equality compares all parts", () => {
    const base = directory(["a", "b"])
    const same = directory(["a", "b"])
    assert.notEqual(base, same)
    assert.notEqual(segmentsOf(base), segmentsOf(same))
    assert.equal(equals(base, same), true)
    const pairs: ReadonlyArray<readonly [AnyPath<T>, AnyPath<T>]> = [
      [base, directory(["a", "c"])],
      [base, directory(["b", "a"])],
      [base, directory(["a", "b", "c"])],
      [base, directory(["a", "B"])],
      [directory(["é"]), directory(["e\u0301"])],
      [base, append(constructors.root, same)],
      [base, append(directory(["a"]), constructors.file(name(
        constructors, "b",
      )))],
    ]
    for (const [left, right] of pairs) {
      assert.equal(expectedEquality(left, right), false)
      assert.equal(equals(left, right), expectedEquality(left, right))
      assert.equal(equals(right, left), false)
    }
  })

  await test(label + " appends and compares 200,000-name paths", () => {
    const count = 200_000
    const firstTexts = Array<string>(count).fill("a")
    const secondTexts = Array<string>(count).fill("b")
    const first = directory(firstTexts)
    const second = directory(secondTexts)
    const same = directory(firstTexts)
    const different = directory([...firstTexts.slice(1), "b"])
    const expected = firstTexts.concat(secondTexts)
    const checkLongPaths = () => {
      assert.equal(sameTexts(textsOf(append(first, second)), expected), true)
      assert.equal(sameTexts(textsOf(append(second)(first)), expected), true)
      assert.equal(equals(first, same), true)
      assert.equal(equals(first, different), false)
    }
    assert.doesNotThrow(checkLongPaths)
  })
}

await suite("POSIX", posix)
await suite("URL", url)
