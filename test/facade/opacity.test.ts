import assert from "node:assert/strict"
import { test } from "node:test"
import { rootOf } from "../../src/domain/path.ts"
import * as facade from "../../src/facade/index.ts"
import type { RootedConstructors, Target } from "../../src/facade/index.ts"
import {
  append, posix, url, segmentsOf, textOf, win32,
} from "../../src/facade/index.ts"
import { name, onDrive, onShare, partsOf } from "./fixtures.ts"

/** Inspects a genuine opaque value's hidden record for the freeze promise. */
const assertFrozen = (value: object) => {
  assert.equal(Object.isFrozen(value), true)
  const keys = Object.getOwnPropertySymbols(value)
  assert.equal(keys.length, 1)
  const key = keys[0]
  assert.ok(key !== undefined)
  const record: unknown = Reflect.get(value, key)
  assert.ok(typeof record === "object" && record !== null)
  assert.equal(Object.isFrozen(record), true)
}

const suite = async <T extends Target>(
  label: string, constructors: RootedConstructors<T>, namespace: object,
) => {
  await test(label + " freezes every constructor and appended path", () => {
    const segment = name(constructors, "a")
    const directory = constructors.directory([segment])
    const file = constructors.file(segment)
    assert.equal(Reflect.set(namespace, "segment", name), false)
    assert.equal(Reflect.set(namespace, "added", name), false)
    assertFrozen(segment)
    const paths = [
      constructors.empty, constructors.root, directory, file,
      append(constructors.root, directory), append(directory, file),
    ]
    for (const path of paths) {
      assertFrozen(path)
      assert.equal(Object.isFrozen(segmentsOf(path)), true)
      assert.equal(Object.isFrozen(rootOf(path)), true)
    }
  })

  await test(label + " copies still read their hidden records", () => {
    const segment = name(constructors, "a")
    const path = constructors.directory([segment])
    assert.deepEqual(Object.getOwnPropertyNames(segment), [])
    assert.deepEqual(Object.getOwnPropertyNames(path), [])
    const falseSegment = { target: "other", text: "different" }
    const falsePath = {
      target: "other", anchor: "abs", endpoint: "other", segments: [],
    }
    const spreadSegment = { ...segment, ...falseSegment }
    const assignedSegment = Object.assign({}, segment, falseSegment)
    assert.equal(textOf(spreadSegment), "a")
    assert.equal(textOf(assignedSegment), "a")
    const spreadPath = { ...path, ...falsePath }
    const assignedPath = Object.assign({}, path, falsePath)
    assert.deepEqual(partsOf(spreadPath), partsOf(path))
    assert.deepEqual(partsOf(assignedPath), partsOf(path))
  })
}

await suite("POSIX", posix, posix)
await suite("Windows drive", onDrive, win32)
await suite("Windows share", onShare, win32)
await suite("URL", url, url)

await test("the public runtime surface is exact", () => {
  assert.deepEqual(Object.getOwnPropertyNames(facade).sort(), [
    "anchorOf", "append", "endpointOf", "equals", "posix", "segmentsOf",
    "targetOf", "textOf", "url", "win32",
  ])
  const shared = [
    "directory", "directoryFrom", "empty", "file", "segment",
  ]
  const texts = ["parse", "parseLenient", "render"]
  assert.deepEqual(Object.getOwnPropertyNames(posix).sort(),
    [...shared, ...texts, "fromWin32", "root"].sort())
  assert.deepEqual(Object.getOwnPropertyNames(win32).sort(),
    [...shared, ...texts, "drive", "share"].sort())
  assert.deepEqual(Object.getOwnPropertyNames(url).sort(),
    [...shared, "root"].sort())
  for (const constructors of [posix, win32, url]) {
    assert.deepEqual(Object.getOwnPropertySymbols(constructors),
      [Symbol.toStringTag])
  }
})
