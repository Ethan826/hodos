import assert from "node:assert/strict"
import { test } from "node:test"
import type { DriveLetter, Segment } from "../../src/facade/index.ts"
import { append, equals, posix, segmentsOf, textOf, win32 } from
  "../../src/facade/index.ts"
import { rootOf } from "../../src/domain/path.ts"
import { name } from "./fixtures.ts"

/** Every drive letter, including the boundaries of its closed vocabulary. */
const letters: ReadonlyArray<DriveLetter> = [
  "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M",
  "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z",
]

await test("every drive letter constructs and reads without throwing", () => {
  for (const letter of letters) {
    const check = () => {
      const drive = win32.drive(letter)
      const spelling = letter + ":\\"
      assert.deepEqual(rootOf(drive), [letter + ":"])
      assert.equal(win32.render(drive), spelling)
      const parsed = win32.parse("abs", "dir", spelling)
      assert.ok("success" in parsed)
      assert.deepEqual(rootOf(parsed.success), [letter + ":"])
    }
    assert.doesNotThrow(check)
  }
})

await test("Windows public operations are total on 200,000-name arrays", () => {
  const size = 200_000
  const segment = name(win32, "a")
  const check = () => {
    const names = Array<Segment<"win32">>(size).fill(segment)
    const directory = win32.directory(names)
    const from = win32.directoryFrom(Array<string>(size).fill("a"))
    assert.ok("success" in from)
    assert.equal(equals(directory, from.success), true)
    const file = win32.file(segment)
    const joined = append(directory, file)
    const converted = posix.fromWin32(joined)
    assert.equal(segmentsOf(converted).length, size + 1)
    const isA = (name: Segment<"posix">) => textOf(name) === "a"
    assert.equal(segmentsOf(converted).every(isA), true)
    const shared = win32.share("Server", "Docs")
    assert.ok("success" in shared)
    const text = win32.render(append(shared.success, joined))
    const strict = win32.parse("abs", "file", text)
    const tolerant = win32.parseLenient("abs", "file",
      text.replaceAll("\\", "/"))
    assert.ok("success" in strict)
    assert.ok("success" in tolerant)
    assert.equal(win32.render(strict.success) === text, true)
    assert.equal(win32.render(tolerant.success) === text, true)
    const sparse = new Array<Segment<"win32">>(size)
    sparse[0] = segment
    sparse[size - 1] = segment
    assert.equal(segmentsOf(win32.directory(sparse)).length, 2)
  }
  assert.doesNotThrow(check)
})
