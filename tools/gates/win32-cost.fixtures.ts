import assert from "node:assert/strict"
import type { Segment } from "../../src/facade/index.ts"
import { append, equals, posix, segmentsOf, textOf, win32 } from
  "../../src/facade/index.ts"

const directory = (size: number) => {
  const result = win32.directoryFrom(Array<string>(size).fill("a"))
  assert.ok("success" in result)
  return result.success
}

const strict = (size: number) => {
  const text = "Z:\\" + "a\\".repeat(size)
  const read = win32.parse("abs", "dir", text)
  assert.ok("success" in read)
  assert.equal(segmentsOf(read.success).length, size)
  const bad = win32.parse("abs", "file", text + "?")
  assert.ok("failure" in bad)
  assert.deepEqual(bad.failure, { _tag: "InvalidName", position: size,
    reason: { _tag: "ForbiddenCharacter", index: 0 } })
}

const lenient = (size: number) => {
  const text = "z:/" + "a//".repeat(size)
  const read = win32.parseLenient("abs", "dir", text)
  assert.ok("success" in read)
  assert.equal(segmentsOf(read.success).length, size)
  const bad = win32.parseLenient("abs", "file", text + "?")
  assert.ok("failure" in bad)
  assert.deepEqual(bad.failure, { _tag: "InvalidName", position: size,
    reason: { _tag: "ForbiddenCharacter", index: 0 } })
}

const holes = (size: number) => {
  const texts = new Array<string>(size)
  texts[0] = "a"
  texts[size - 1] = "b"
  const path = win32.directoryFrom(texts)
  assert.ok("success" in path)
  assert.equal(segmentsOf(path.success).length, 2)
  texts[size - 1] = "?"
  const result = win32.directoryFrom(texts)
  assert.ok("failure" in result)
  assert.deepEqual(result.failure, { position: size - 1,
    reason: { _tag: "ForbiddenCharacter", index: 0 } })
}

const join = (size: number) => {
  const first = append(win32.drive("Z"), directory(size))
  const second = directory(size)
  const joined = append(first, second)
  assert.equal(segmentsOf(joined).length, size * 2)
  assert.equal(win32.render(joined) === "Z:\\" + "a\\".repeat(size * 2), true)
}

const compare = (size: number) => {
  const first = directory(size)
  const second = directory(size)
  assert.equal(equals(first, second), true)
  const last = win32.segment("b")
  assert.ok("success" in last)
  const different = append(directory(size - 1), win32.directory([last.success]))
  assert.equal(equals(first, different), false)
}

const convert = (size: number) => {
  const first = directory(size)
  const converted = posix.fromWin32(first)
  assert.equal(segmentsOf(converted).length, size)
  const isA = (name: Segment<"posix">) => textOf(name) === "a"
  assert.equal(segmentsOf(converted).every(isA), true)
}

const shares = (size: number) => {
  const server = "S".repeat(size)
  const name = "d".repeat(size)
  const share = win32.share(server, name)
  assert.ok("success" in share)
  assert.equal(win32.render(share.success) ===
    "\\\\" + server + "\\" + name + "\\", true)
  const text = "\\\\" + server + "\\" + name + "\\"
  const strict = win32.parse("abs", "dir", text)
  const lenient = win32.parseLenient("abs", "dir", "//" + server + "/" + name)
  assert.ok("success" in strict)
  assert.ok("success" in lenient)
  assert.equal(equals(strict.success, lenient.success), true)
  const bad = win32.share(server, name + ".")
  assert.ok("failure" in bad)
  assert.deepEqual(bad.failure, { _tag: "InvalidShareName",
    reason: { _tag: "TrailingDotOrSpace", index: size } })
  const badServer = win32.share(server + "?", name)
  assert.ok("failure" in badServer)
  assert.deepEqual(badServer.failure, { _tag: "InvalidServer" })
}

const runs = (size: number) => {
  const text = "a" + ". ".repeat(size)
  const withEnd = text + "b"
  const strict = win32.parse("rel", "file", withEnd)
  assert.ok("success" in strict)
  assert.equal(win32.render(strict.success) === withEnd, true)
  const failure = win32.parse("rel", "file", text)
  assert.ok("failure" in failure)
  assert.deepEqual(failure.failure, { _tag: "InvalidName", position: 0,
    reason: { _tag: "TrailingDotOrSpace", index: 1 } })
  const separatorRun = "Z:" + "/".repeat(size) + withEnd
  const lenient = win32.parseLenient("abs", "file", separatorRun)
  assert.ok("success" in lenient)
  assert.equal(win32.render(lenient.success) === "Z:\\" + withEnd, true)
  const lenientFailure = win32.parseLenient("rel", "file", text)
  assert.ok("failure" in lenientFailure)
  assert.deepEqual(lenientFailure.failure, { _tag: "InvalidName", position: 0,
    reason: { _tag: "TrailingDotOrSpace", index: 1 } })
  const shareFailure = win32.share("server", text)
  assert.ok("failure" in shareFailure)
  assert.deepEqual(shareFailure.failure, { _tag: "InvalidShareName",
    reason: { _tag: "TrailingDotOrSpace", index: 1 } })
  const last = win32.segment(withEnd + "\ud800")
  assert.ok("failure" in last)
  assert.deepEqual(last.failure,
    { _tag: "UnpairedSurrogate", index: withEnd.length })
}

/** A strict reader must refuse the first empty name in a separator run. */
const strictSeparators = (size: number) => {
  const text = "Z:\\" + "\\".repeat(size) + "a"
  const read = win32.parse("abs", "file", text)
  assert.ok("failure" in read)
  assert.deepEqual(read.failure, { _tag: "InvalidName", position: 0,
    reason: { _tag: "EmptySegment" } })
}

/** Long admitted names and share roots also exercise the path operations. */
const longPaths = (size: number) => {
  const server = "S".repeat(size)
  const name = "a" + ". ".repeat(size) + "b"
  const root = win32.share(server, name)
  const child = win32.directoryFrom([name, name])
  assert.ok("success" in root && "success" in child)
  const joined = append(root.success, child.success)
  const text = "\\\\" + server + "\\" + name + "\\" + name + "\\" + name + "\\"
  assert.equal(win32.render(joined) === text, true)
  const read = win32.parse("abs", "dir", text)
  assert.ok("success" in read)
  assert.equal(equals(joined, read.success), true)
  const different = win32.share(server, name.slice(0, -1) + "c")
  assert.ok("success" in different)
  assert.equal(equals(joined, append(different.success, child.success)), false)
  const converted = posix.fromWin32(child.success)
  assert.equal(posix.render(converted) === name + "/" + name + "/", true)
}

/** Smaller doubling samples expose a quadratic scan before a timeout. */
const backtracking = (size: number) => {
  const text = "a" + ". ".repeat(size) + "b"
  const reading = win32.parse("rel", "file", text)
  assert.ok("success" in reading)
  assert.equal(win32.render(reading.success) === text, true)
}

/** Smaller doubling samples expose a per-name list copy. */
const copying = (size: number) => {
  const name = win32.segment("a")
  assert.ok("success" in name)
  const names = Array<typeof name.success>(size).fill(name.success)
  const path = win32.directory(names)
  assert.equal(segmentsOf(path).length, size)
}

const workloads = {
  strict, lenient, holes, join, compare, convert, shares, runs,
  strictSeparators, longPaths, backtracking, copying,
}
const [workload, rawSize] = process.argv.slice(2)
const size = Number(rawSize)
assert.ok(Number.isSafeInteger(size) && size > 0)
const selected = Object.entries(workloads).find(([name]) => name === workload)
assert.ok(selected !== undefined)
const [, run] = selected
run(128)
const start = process.cpuUsage()
run(size)
const { user, system } = process.cpuUsage(start)
console.log(JSON.stringify({ cpu: user + system,
  rss: process.resourceUsage().maxRSS }))
