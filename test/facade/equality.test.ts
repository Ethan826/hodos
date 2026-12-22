import assert from "node:assert/strict"
import { test } from "node:test"
import {
  append, equals, posix, url, win32, segmentsOf,
} from "../../src/facade/index.ts"
import type {
  AnyPath, Constructors, DirectoryEndpoint, Path, Target,
} from "../../src/facade/index.ts"
import {
  name, names, rootedPartsOf as partsOf, sameTexts, textsOf, windowsRoots,
} from "./fixtures.ts"

/** Compares the observable parts independently of the library's equality. */
const expectedEquality = <T extends Target>(
  left: AnyPath<T>, right: AnyPath<T>,
) => {
  const first = partsOf(left)
  const second = partsOf(right)
  const matches = (text: string, index: number) => text === second.texts[index]
  return first.target === second.target
    && first.anchor === second.anchor
    && sameTexts(first.root, second.root)
    && first.endpoint === second.endpoint
    && first.texts.length === second.texts.length
    && first.texts.every(matches)
}

const suite = async <T extends Target>(
  label: string, constructors: Constructors<T>,
  root: Path<T, "abs", DirectoryEndpoint<T>>,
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
      [base, append(root, same)],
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
    const expected = firstTexts.concat(secondTexts)
    const checkLongPaths = () => {
      const first = directory(firstTexts)
      const second = directory(secondTexts)
      const same = directory(firstTexts)
      const different = directory([...firstTexts.slice(1), "b"])
      assert.equal(sameTexts(textsOf(append(first, second)), expected), true)
      assert.equal(sameTexts(textsOf(append(second)(first)), expected), true)
      assert.equal(equals(first, same), true)
      assert.equal(equals(first, different), false)
    }
    assert.doesNotThrow(checkLongPaths)
  })
}

await suite("POSIX", posix, posix.root)
await suite("URL", url, url.root)

await suite("Windows", win32, win32.drive("Z"))

await test("Windows equality compares each root field and case", () => {
  const relative = win32.directory([name(win32, "a")])
  for (const first of windowsRoots) {
    for (const second of windowsRoots) {
      const left = append(first, relative)
      const right = append(second, relative)
      assert.equal(equals(left, right), expectedEquality(left, right))
    }
  }
})
