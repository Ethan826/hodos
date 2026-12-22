import assert from "node:assert/strict"
import { test } from "node:test"
import type { AnyPath } from "../../src/facade/index.ts"
import { anchorOf, append, endpointOf, equals, win32 } from
  "../../src/facade/index.ts"
import { rootOf } from "../../src/domain/path.ts"
import { name, names, rootedPartsOf, share } from "./fixtures.ts"

const roots = [
  { value: win32.drive("C"), words: ["C:"], spelling: "C:\\" },
  { value: win32.drive("Z"), words: ["Z:"], spelling: "Z:\\" },
  { value: share("server", "docs"), words: ["", "", "server", "docs"],
    spelling: "\\\\server\\docs\\" },
  { value: share("Server", "docs"), words: ["", "", "Server", "docs"],
    spelling: "\\\\Server\\docs\\" },
  { value: share("server", "Docs"), words: ["", "", "server", "Docs"],
    spelling: "\\\\server\\Docs\\" },
  { value: share("server", "data"), words: ["", "", "server", "data"],
    spelling: "\\\\server\\data\\" },
  { value: share("backup", "docs"), words: ["", "", "backup", "docs"],
    spelling: "\\\\backup\\docs\\" },
]

const directory = (texts: ReadonlyArray<string>) =>
  win32.directory(names(win32, texts))
const file = (text: string) => win32.file(name(win32, text))

const checkRoundTrip = (
  path: AnyPath<"win32">, spelling: string,
) => {
  assert.equal(win32.render(path), spelling)
  const result = win32.parse(anchorOf(path), endpointOf(path), spelling)
  assert.ok("success" in result)
  assert.deepEqual(rootedPartsOf(result.success), rootedPartsOf(path))
}

await test("root spellings are distinct and survive composition and reading",
  () => {
    const paths: Array<AnyPath<"win32">> = [
      win32.empty, directory(["a"]), file("a"), file("A"),
    ]
    for (const { value, words, spelling } of roots) {
      assert.deepEqual(rootOf(value), words)
      checkRoundTrip(value, spelling)
      const base = append(value, directory(["a", "a"]))
      const child = append(directory(["b"]), file("c"))
      const joined = append(base, child)
      assert.deepEqual(rootOf(joined), words)
      assert.equal(win32.render(joined),
        win32.render(base) + win32.render(child))
      checkRoundTrip(base, spelling + "a\\a\\")
      checkRoundTrip(joined, spelling + "a\\a\\b\\c")
      checkRoundTrip(append(base, win32.empty), spelling + "a\\a\\")
      paths.push(value, base, joined)
    }
    for (const [index, first] of paths.entries()) {
      for (const [other, second] of paths.entries()) {
        assert.equal(equals(first, second), index === other)
        assert.equal(
          win32.render(first) === win32.render(second), index === other,
        )
      }
    }
  })

await test("rendering append joins the texts, with an empty word as identity",
  () => {
    const rootPath = (item: typeof roots[number]) => item.value
    const bases = [win32.empty, directory(["a"]), ...roots.map(rootPath)]
    const children = [win32.empty, directory(["x", "y"]), file("z")]
    const word = (path: AnyPath<"win32">) => {
      const spelling = win32.render(path)
      return spelling === ".\\" ? "" : spelling
    }
    for (const base of bases) {
      for (const child of children) {
        const text = word(base) + word(child)
        const result = append(base, child)
        assert.equal(win32.render(result), text === "" ? ".\\" : text)
        assert.deepEqual(rootOf(result), rootOf(base))
      }
    }
  })
