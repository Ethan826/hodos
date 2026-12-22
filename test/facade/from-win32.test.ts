import assert from "node:assert/strict"
import { test } from "node:test"
import { append, posix, win32 } from "../../src/facade/index.ts"
import {
  name, names, rootedPartsOf as partsOf, shortTexts,
} from "./fixtures.ts"

const words = [
  [], ["a"], [" x"], ["é", "e\u0301"], ["%2F", "~", "a"], ["a", "b.c", "a"],
]
const directory = (texts: ReadonlyArray<string>) =>
  win32.directory(names(win32, texts))
const fileIn = (texts: ReadonlyArray<string>) =>
  append(directory(texts), win32.file(name(win32, "f.ts")))

await test("fromWin32 keeps the names and the end of a relative path", () => {
  for (const texts of words) {
    const common = { target: "posix", root: [], anchor: "rel" }
    assert.deepEqual(partsOf(posix.fromWin32(directory(texts))),
      { ...common, endpoint: "dir", texts })
    assert.deepEqual(partsOf(posix.fromWin32(fileIn(texts))),
      { ...common, endpoint: "file", texts: [...texts, "f.ts"] })
  }
  assert.equal(posix.render(posix.fromWin32(fileIn(["a", "b"]))), "a/b/f.ts")
  assert.equal(posix.render(posix.fromWin32(win32.empty)), "./")
})

await test("converting a joined path joins the converted paths", () => {
  for (const first of words) {
    for (const second of words) {
      for (const child of [directory(second), fileIn(second)]) {
        const base = directory(first)
        assert.deepEqual(
          partsOf(posix.fromWin32(append(base, child))),
          partsOf(append(posix.fromWin32(base), posix.fromWin32(child))),
        )
      }
    }
  }
})

/** Every UTF-16 unit, alone and on each side of a letter. */
const unitTexts = () => {
  const texts: Array<string> = []
  for (let unit = 0; unit <= 0xffff; unit += 1) {
    const character = String.fromCharCode(unit)
    texts.push(character, "a" + character, character + "a")
  }
  return texts
}

await test("every valid Windows name is a valid POSIX name", () => {
  const special = [
    "a", ".", " ", "/", "\\", "\0", ":", "\u0001", "\ud800", "\udc00",
  ]
  const more = ["a", ".", " ", "<", ">", '"', "|", "?", "*", "¹", "²", "³"]
  let accepted = 0
  const inputs = unitTexts().concat(shortTexts(special, 4), shortTexts(more, 3))
  for (const text of inputs) {
    if ("success" in win32.segment(text)) {
      accepted += 1
      const message = JSON.stringify(text)
      assert.equal("success" in posix.segment(text), true, message)
    }
  }
  assert.ok(accepted > 100_000)
})
