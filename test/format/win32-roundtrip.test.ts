import assert from "node:assert/strict"
import { test } from "node:test"
import type { AnyPath } from "../../src/domain/path.ts"
import { anchorOf, compose, endpointOf } from "../../src/domain/path.ts"
import { parse } from "../../src/format/win32-parse.ts"
import { render } from "../../src/format/win32-render.ts"
import { name, names, rootedPartsOf, share, win32 } from "../domain/fixtures.ts"

const roots = [
  { value: win32.drive("C"), spelling: "C:\\" },
  { value: win32.drive("Z"), spelling: "Z:\\" },
  { value: share("server", "docs"), spelling: "\\\\server\\docs\\" },
  { value: share("Server", "docs"), spelling: "\\\\Server\\docs\\" },
  { value: share("server", "Docs"), spelling: "\\\\server\\Docs\\" },
  { value: share("server", "data"), spelling: "\\\\server\\data\\" },
  { value: share("backup", "docs"), spelling: "\\\\backup\\docs\\" },
]

const directory = (texts: ReadonlyArray<string>) =>
  win32.directory(names(win32, texts))
const file = (text: string) => win32.file(name(win32, text))

const checkRoundTrip = (
  path: AnyPath<"win32">, spelling: string,
) => {
  assert.equal(render(path), spelling)
  const result = parse(anchorOf(path), endpointOf(path), spelling)
  assert.ok("success" in result)
  assert.deepEqual(rootedPartsOf(result.success), rootedPartsOf(path))
}

await test("root spellings are distinct and survive composition and reading",
  () => {
    const paths: Array<AnyPath<"win32">> = [
      win32.empty, directory(["a"]), file("a"), file("A"),
    ]
    for (const { value, spelling } of roots) {
      checkRoundTrip(value, spelling)
      const base = compose(value, directory(["a", "a"]))
      const child = compose(directory(["b"]), file("c"))
      const joined = compose(base, child)
      assert.equal(render(joined),
        render(base) + render(child))
      checkRoundTrip(base, spelling + "a\\a\\")
      checkRoundTrip(joined, spelling + "a\\a\\b\\c")
      checkRoundTrip(compose(base, win32.empty), spelling + "a\\a\\")
      paths.push(value, base, joined)
    }
    for (const [index, first] of paths.entries()) {
      for (const [other, second] of paths.entries()) {
        assert.equal(
          render(first) === render(second), index === other,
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
      const spelling = render(path)
      return spelling === ".\\" ? "" : spelling
    }
    for (const base of bases) {
      for (const child of children) {
        const text = word(base) + word(child)
        const result = compose(base, child)
        assert.equal(render(result), text === "" ? ".\\" : text)
      }
    }
  })
