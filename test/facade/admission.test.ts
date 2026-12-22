import assert from "node:assert/strict"
import { test } from "node:test"
import { posix, textOf, url, win32 } from "../../src/facade/index.ts"
import type {
  Constructors, InvalidSegment, Target,
} from "../../src/facade/index.ts"

const alphabet = [
  "a", ".", "/", "\\", "%", "\0", "\u0001", "\u007f", "\u0080",
  "\ud800", "\udc00", " ",
]
const emptyWord = ""

/** Independent UTF-16 oracle using numeric ranges and code points. */
const expectedFault = (
  target: Target, text: string,
): InvalidSegment<Target> | undefined => {
  if (text === emptyWord) return { _tag: "EmptySegment" }
  if (text === "." || text === "..") return { _tag: "DotSegment", text }
  let index = 0
  for (const character of text) {
    const point = character.codePointAt(0)
    assert.ok(point !== undefined)
    if (point >= 0xd800 && point <= 0xdfff) {
      return { _tag: "UnpairedSurrogate", index }
    }
    index += character.length
  }
  index = 0
  for (const character of text) {
    if (forbidden(target, character)) {
      return { _tag: "ForbiddenCharacter", index }
    }
    index += character.length
  }
  return target === "win32" ? windowsFault(text) : undefined
}

const devices = [
  "CON", "PRN", "AUX", "NUL", "CONIN$", "CONOUT$",
  "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
  "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
  "COM\u00b9", "COM\u00b2", "COM\u00b3", "LPT\u00b9", "LPT\u00b2", "LPT\u00b3",
]

/** The start of a text without the characters of `ending` at its end. */
const without = (text: string, ending: string) => {
  let end = text.length
  while (end > 0 && ending.includes(text.charAt(end - 1))) end -= 1
  return text.slice(0, end)
}

/** The two faults of Windows names, found without expressions. */
const windowsFault = (text: string): InvalidSegment<"win32"> | undefined => {
  const index = without(text, " .").length
  if (index < text.length) return { _tag: "TrailingDotOrSpace", index }
  const [start = ""] = text.split(".")
  return devices.includes(without(start, " ").toUpperCase())
    ? { _tag: "ReservedName" } : undefined
}

/** POSIX and URL separators and the URL ASCII control range. */
const forbidden = (target: Target, character: string) => {
  const point = character.codePointAt(0)
  assert.ok(point !== undefined)
  if (character === "/" || point === 0) return true
  if (target === "win32") return point <= 31 || '<>:"\\|?*'.includes(character)
  return target === "url" && (
    character === "\\" || (point >= 1 && point <= 31) || point === 127
  )
}

const checkAdmission = <T extends Target>(
  target: T, constructors: Constructors<T>, text: string,
) => {
  const fault = expectedFault(target, text)
  const actual = constructors.segment(text)
  const message = JSON.stringify(text)
  if (fault !== undefined) {
    assert.deepEqual(actual, { _tag: "Failure", failure: fault }, message)
  } else {
    assert.ok("success" in actual, message)
    assert.equal(textOf(actual.success), text, message)
  }
}

/** Enumerates the empty word and every word through four UTF-16 units. */
const allShortStrings = () => {
  const words = [emptyWord]
  let level = [emptyWord]
  for (let length = 1; length <= 4; length += 1) {
    const extend = (prefix: string) => {
      const appendCharacter = (character: string) => prefix + character
      return alphabet.map(appendCharacter)
    }
    level = level.flatMap(extend)
    words.push(...level)
  }
  return words
}

const pointAt = (_unused: unknown, point: number) => point
const boundaryPoints = [
  ...Array.from({ length: 0xa1 }, pointAt),
  0xd7ff, 0xd800, 0xdbff, 0xdc00, 0xdfff, 0xe000, 0x10ffff,
]

const everywhere = [
  "é", "e\u0301", "\u{1f600}", "A", "a", "%2F", "#", "~", " a",
]
const notOnWindows = ["...", "CON", "a:b", "?", "a ", " "]
const preserved = {
  posix: [...everywhere, ...notOnWindows],
  url: [...everywhere, ...notOnWindows],
  win32: [
    ...everywhere, "COM10", "CONIFER", "COM", "COM0", "NULL", "a.NUL",
    "CON-1", ".a", "a b.c", "\u007f", "\u0080",
  ],
}

const admissionSuite = async <T extends Target>(
  target: T, constructors: Constructors<T>,
) => {
  await test(`${target} admission of every short string`, () => {
    for (const text of allShortStrings()) {
      checkAdmission(target, constructors, text)
    }
  })
  await test(`${target} admission at code point boundaries`, () => {
    for (const point of boundaryPoints) {
      const character = String.fromCodePoint(point)
      checkAdmission(target, constructors, character)
      checkAdmission(target, constructors, "a" + character + "b")
    }
  })
  await test(`${target} preserves accepted texts exactly`, () => {
    for (const text of preserved[target]) {
      const actual = constructors.segment(text)
      assert.ok("success" in actual, text)
      assert.equal(textOf(actual.success), text)
    }
  })
}

await admissionSuite("posix", posix)
await admissionSuite("win32", win32)
await admissionSuite("url", url)

await test("win32 refuses every device name in every spelling", () => {
  const refused = { _tag: "Failure", failure: { _tag: "ReservedName" } }
  for (const device of devices) {
    const small = device.toLowerCase()
    const mixed = device.charAt(0) + small.slice(1)
    for (const text of [device, small, mixed]) {
      for (const ending of ["", ".txt", ".tar.gz", " .txt", "  ..a"]) {
        assert.deepEqual(win32.segment(text + ending), refused, text + ending)
      }
      assert.ok("success" in win32.segment(text + "x"), text)
      assert.ok("success" in win32.segment("x" + text), text)
    }
  }
})
