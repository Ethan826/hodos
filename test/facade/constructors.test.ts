import assert from "node:assert/strict"
import { test } from "node:test"
import * as fc from "fast-check"
import {
  append, posix, url, segmentsOf,
} from "../../src/facade/index.ts"
import type {
  RootedConstructors, Path, Target, DirectoryEndpoint, Segment,
} from "../../src/facade/index.ts"
import type { Vocabulary } from "./fixtures.ts"
import { name, names, onDrive, onShare, partsOf } from "./fixtures.ts"

const suite = async <T extends Target>(
  constructors: RootedConstructors<T>, vocabulary: Vocabulary<T>,
  root: ReadonlyArray<string>,
) => {
  const { target, directory, file } = vocabulary
  await test(target + " empty, root and file have specified parts", () => {
    assert.deepEqual(partsOf(constructors.empty), {
      target, root: [], anchor: "rel", endpoint: directory, texts: [],
    })
    assert.deepEqual(partsOf(constructors.root), {
      target, root, anchor: "abs", endpoint: directory, texts: [],
    })
    assert.deepEqual(partsOf(constructors.file(name(constructors, "a"))), {
      target, root: [], anchor: "rel", endpoint: file, texts: ["a"],
    })
  })

  await test(target + " directory preserves all names and agrees with its fold",
    async () => {
      const check = (texts: Array<string>) => {
        const admitted = names(constructors, texts)
        const path = constructors.directory(admitted)
        const add = (
          base: Path<T, "rel", DirectoryEndpoint<T>>,
          text: string,
        ) => append(base, constructors.directory([name(constructors, text)]))
        const folded = texts.reduce(add, constructors.empty)
        assert.deepEqual(partsOf(path), {
          target, root: [], anchor: "rel", endpoint: directory, texts,
        })
        assert.deepEqual(partsOf(path), partsOf(folded))
      }
      check(["b", "a", "b", "c"])
      const word = fc.array(fc.constantFrom("a", "b", "é", "e\u0301", " a"))
      await fc.assert(fc.property(word, check))
    })

  await test(target + " directory copies a caller-owned array", () => {
    const admitted = names(constructors, ["a", "b"])
    assert.equal(Object.isFrozen(admitted), false)
    const path = constructors.directory(admitted)
    assert.equal(Object.isFrozen(admitted), false)
    admitted.splice(0, 2, name(constructors, "c"))
    assert.deepEqual(partsOf(path), {
      target, root: [], anchor: "rel", endpoint: directory, texts: ["a", "b"],
    })
    assert.notEqual(segmentsOf(path), admitted)
  })

  await test(target + " directory skips holes in an ordinary array", () => {
    const admitted = new Array<Segment<T>>(4)
    admitted[0] = name(constructors, "a")
    admitted[2] = name(constructors, "c")
    assert.equal(Object.isFrozen(admitted), false)
    const path = constructors.directory(admitted)
    assert.equal(Object.isFrozen(admitted), false)
    const segments = segmentsOf(path)
    assert.equal(segments.length, 2)
    for (const segment of segments) {
      assert.ok(segment)
    }
    assert.deepEqual(partsOf(path), {
      target, root: [], anchor: "rel", endpoint: directory, texts: ["a", "c"],
    })
  })
}

const windows: Vocabulary<"win32"> = {
  target: "win32", directory: "dir", file: "file",
}

await suite(posix, { target: "posix", directory: "dir", file: "file" }, [""])
await suite(onDrive, windows, ["C:"])
await suite(onShare, windows, ["", "", "server", "docs"])
await suite(url, {
  target: "url", directory: "trailingSlash", file: "noTrailingSlash",
}, [""])
