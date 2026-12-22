import assert from "node:assert/strict"
import type { Constructors, Target } from "../../src/facade/index.ts"
import {
  append, posix, segmentsOf, textOf, url,
} from "../../src/facade/index.ts"

/** Drives all public text operations and both targets' name admission. */
const manyNames = (size: number) => {
  const names = Array<string>(size).fill("a")
  const directory = posix.directoryFrom(names)
  const decoded = url.directoryFrom(names)
  assert.ok("success" in directory)
  assert.ok("success" in decoded)
  assert.equal(segmentsOf(decoded.success).length, size)
  const absolute = append(posix.root, directory.success)
  const text = posix.render(absolute)
  const strict = posix.parse("abs", "dir", text)
  const lenient = posix.parseLenient("abs", "dir", text.replaceAll("a/", "a//"))
  assert.ok("success" in strict)
  assert.ok("success" in lenient)
  assert.equal(segmentsOf(strict.success).length, size)
  assert.equal(posix.render(lenient.success) === text, true)
}

/** Checks exact text and the index of a fault at the end of a long name. */
const checkAdmission = <T extends Target>(
  target: Constructors<T>, text: string,
) => {
  const admitted = target.segment(text)
  assert.ok("success" in admitted)
  assert.equal(textOf(admitted.success) === text, true)
  const refused = target.segment(text + "\ud800")
  assert.ok("failure" in refused)
  assert.deepEqual(refused.failure,
    { _tag: "UnpairedSurrogate", index: text.length })
  const directory = target.directoryFrom([text])
  assert.ok("success" in directory)
  const segments = segmentsOf(directory.success)
  assert.equal(segments.length, 1)
  const first = segments[0]
  assert.ok(first !== undefined)
  assert.equal(textOf(first) === text, true)
}

/** Uses a single long name and faults at its last UTF-16 unit. */
const longName = (size: number) => {
  const text = "a".repeat(size)
  checkAdmission(posix, text)
  checkAdmission(url, text)
  const strict = posix.parse("rel", "file", text)
  const lenient = posix.parseLenient("rel", "dir", text)
  assert.ok("success" in strict)
  assert.ok("success" in lenient)
  assert.equal(posix.render(strict.success) === text, true)
  assert.equal(posix.render(lenient.success) === text + "/", true)
}

const [workload, rawSize] = process.argv.slice(2)
const size = Number(rawSize)
assert.ok(Number.isSafeInteger(size) && size > 0)
assert.ok(workload === "names" || workload === "units")
const run = workload === "names" ? manyNames : longName
run(128)
const start = process.cpuUsage()
run(size)
const { user, system } = process.cpuUsage(start)
console.log(JSON.stringify({ cpu: user + system,
  rss: process.resourceUsage().maxRSS }))
