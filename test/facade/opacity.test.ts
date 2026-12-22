import assert from "node:assert/strict"
import { test } from "node:test"
import * as facade from "../../src/facade/index.ts"
import type { Constructors, Target } from "../../src/facade/index.ts"
import {
  append, posix, url, segmentsOf, textOf,
} from "../../src/facade/index.ts"
import { name, partsOf } from "./fixtures.ts"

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
  label: string, constructors: Constructors<T>,
) => {
  await test(label + " freezes every constructor and appended path", () => {
    const segment = name(constructors, "a")
    const directory = constructors.directory([segment])
    const file = constructors.file(segment)
    assert.equal(Reflect.set(constructors, "segment", name), false)
    assert.equal(Reflect.set(constructors, "added", name), false)
    assertFrozen(segment)
    const paths = [
      constructors.empty, constructors.root, directory, file,
      append(constructors.root, directory), append(directory, file),
    ]
    for (const path of paths) {
      assertFrozen(path)
      assert.equal(Object.isFrozen(segmentsOf(path)), true)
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

await suite("POSIX", posix)
await suite("URL", url)

await test("the public runtime surface is exact", () => {
  assert.deepEqual(Object.getOwnPropertyNames(facade).sort(), [
    "anchorOf", "append", "endpointOf", "equals", "posix", "segmentsOf",
    "targetOf", "textOf", "url",
  ])
  const shared = [
    "directory", "directoryFrom", "empty", "file", "root", "segment",
  ]
  const texts = ["parse", "parseLenient", "render"]
  assert.deepEqual(Object.getOwnPropertyNames(posix).sort(),
    [...shared, ...texts].sort())
  assert.deepEqual(Object.getOwnPropertyNames(url).sort(), shared)
  for (const constructors of [posix, url]) {
    assert.deepEqual(Object.getOwnPropertySymbols(constructors),
      [Symbol.toStringTag])
  }
})
