import assert from "node:assert/strict"
import { test } from "node:test"
import type { AnyPath } from "../../src/domain/path.ts"
import { compose, equals, rootWordsOf } from "../../src/domain/path.ts"
import type { DriveLetter } from "../../src/domain/start.ts"
import { name, names, share, win32 } from "./fixtures.ts"

const roots = [
  { value: win32.drive("C"), words: ["C:"] },
  { value: win32.drive("Z"), words: ["Z:"] },
  { value: share("server", "docs"), words: ["", "", "server", "docs"] },
  { value: share("Server", "docs"), words: ["", "", "Server", "docs"] },
  { value: share("server", "Docs"), words: ["", "", "server", "Docs"] },
  { value: share("server", "data"), words: ["", "", "server", "data"] },
  { value: share("backup", "docs"), words: ["", "", "backup", "docs"] },
]

const directory = (texts: ReadonlyArray<string>) =>
  win32.directory(names(win32, texts))
const file = (text: string) => win32.file(name(win32, text))

await test("roots are distinct and survive composition",
  () => {
    const paths: Array<AnyPath<"win32">> = [
      win32.empty, directory(["a"]), file("a"), file("A"),
    ]
    for (const { value, words } of roots) {
      assert.deepEqual(rootWordsOf(value), words)
      const base = compose(value, directory(["a", "a"]))
      const child = compose(directory(["b"]), file("c"))
      const joined = compose(base, child)
      assert.deepEqual(rootWordsOf(joined), words)
      paths.push(value, base, joined)
    }
    for (const [index, first] of paths.entries()) {
      for (const [other, second] of paths.entries()) {
        assert.equal(equals(first, second), index === other)
      }
    }
  })

await test("composition keeps the root of the base", () => {
  const rootPath = (item: typeof roots[number]) => item.value
  const bases = [win32.empty, directory(["a"]), ...roots.map(rootPath)]
  const children = [win32.empty, directory(["x", "y"]), file("z")]
  for (const base of bases) {
    for (const child of children) {
      assert.deepEqual(rootWordsOf(compose(base, child)), rootWordsOf(base))
    }
  }
})

const drive = win32.drive("C")
const shared = share("server", "docs")

await test("paths on different roots are different", () => {
  const onDrive = compose(drive, file("a"))
  assert.equal(equals(onDrive, compose(win32.drive("C"), file("a"))), true)
  assert.equal(equals(onDrive, compose(win32.drive("D"), file("a"))), false)
  assert.equal(equals(onDrive, compose(shared, file("a"))), false)
})

/** Every drive letter, including the boundaries of its closed vocabulary. */
const letters: ReadonlyArray<DriveLetter> = [
  "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M",
  "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z",
]

await test("every drive letter constructs without throwing", () => {
  for (const letter of letters) {
    const check = () => {
      const drive = win32.drive(letter)
      assert.deepEqual(rootWordsOf(drive), [letter + ":"])
    }
    assert.doesNotThrow(check)
  }
})
