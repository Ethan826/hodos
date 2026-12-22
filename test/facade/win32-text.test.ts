import assert from "node:assert/strict"
import { test } from "node:test"
import type {
  Anchor, AnyPath, Endpoint, InvalidPath, InvalidSegment, Result,
} from "../../src/facade/index.ts"
import { append, equals, segmentsOf, win32 } from "../../src/facade/index.ts"
import {
  name, names, share as makeShare, rootedPartsOf as partsOf,
  sameTexts, shortTexts, textsOf,
} from "./fixtures.ts"

type WindowsPath = AnyPath<"win32">
type Fault = InvalidPath<"win32">
type Reading = Result<WindowsPath, Fault>

const anchors: ReadonlyArray<Anchor> = ["rel", "abs"]
const endpoints: ReadonlyArray<Endpoint<"win32">> = ["file", "dir"]
const drive = win32.drive("C")
const shared = makeShare("server", "docs")

/** What a reading holds, short enough to compare. */
const outcomeOf = (reading: Reading) => "success" in reading
  ? { text: win32.render(reading.success) } : { failure: reading.failure }

const directory = (texts: ReadonlyArray<string>) =>
  win32.directory(names(win32, texts))
const file = (text: string) => win32.file(name(win32, text))

await test("render writes each kind of Windows path", () => {
  const cases: ReadonlyArray<readonly [WindowsPath, string]> = [
    [win32.empty, ".\\"],
    [drive, "C:\\"],
    [win32.drive("Z"), "Z:\\"],
    [shared, "\\\\server\\docs\\"],
    [directory(["a", "b"]), "a\\b\\"],
    [append(directory(["a"]), file("b")), "a\\b"],
    [append(drive, directory(["a"])), "C:\\a\\"],
    [append(drive, file("a b.txt")), "C:\\a b.txt"],
    [append(shared, directory(["a"])), "\\\\server\\docs\\a\\"],
    [append(shared, file("a")), "\\\\server\\docs\\a"],
  ]
  for (const [path, text] of cases) assert.equal(win32.render(path), text)
})

await test("paths on different roots are different", () => {
  const onDrive = append(drive, file("a"))
  assert.equal(equals(onDrive, append(win32.drive("C"), file("a"))), true)
  assert.equal(equals(onDrive, append(win32.drive("D"), file("a"))), false)
  assert.equal(equals(onDrive, append(shared, file("a"))), false)
})

const nameFault = (reason: InvalidSegment<"win32">) => ({
  _tag: "Failure", failure: { _tag: "InvalidShareName", reason },
})

await test("share accepts host names and Windows names only", () => {
  for (const [server, share] of [
    ["server", "docs"], ["10.0.0.1", "C$"], ["a-b_c.example", "a b"],
    ["S", "pipes"], ["s", "mailslot1"], ["s", "mailſlot"],
  ] satisfies Array<[string, string]>) {
    const result = win32.share(server, share)
    assert.ok("success" in result, server)
    assert.equal(win32.render(result.success), `\\\\${server}\\${share}\\`)
  }
  for (const server of [
    "", ".", "?", "..", "-a", "a\\b", "a/b", "a b", "é", "a:", "a\n",
  ]) {
    assert.deepEqual(win32.share(server, "docs"),
      { _tag: "Failure", failure: { _tag: "InvalidServer" } }, server)
  }
  assert.deepEqual(win32.share("s", ""), nameFault({ _tag: "EmptySegment" }))
  assert.deepEqual(win32.share("s", "a\\b"),
    nameFault({ _tag: "ForbiddenCharacter", index: 1 }))
  for (const share of ["pipe", "PIPE", "mailslot", "MailSlot", "NUL"]) {
    assert.deepEqual(win32.share("s", share),
      nameFault({ _tag: "ReservedName" }), share)
  }
})

/** The strict grammar over the short alphabet, apart from the parser. */
const word = String.raw`(?!\.{1,2}(?:\\|$))[ac.]*[ac]`
const root = String.raw`(?:C:|\\\\[ac][ac.]*\\${word})\\`
const grammar = {
  rel: {
    file: new RegExp(`^${word}(?:\\\\${word})*$`, "u"),
    dir: new RegExp(`^(?:\\.\\\\|(?:${word}\\\\)+)$`, "u"),
  },
  abs: {
    file: new RegExp(`^${root}(?:${word}\\\\)*${word}$`, "u"),
    dir: new RegExp(`^${root}(?:${word}\\\\)*$`, "u"),
  },
}

await test("parse accepts exactly the texts of the grammar, unchanged", () => {
  const texts = shortTexts(["a", "c", ".", "\\", "/", "C:"], 5)
  const underRoots = (text: string) => ["C:\\" + text, "\\\\a\\c\\" + text]
  let accepted = 0
  for (const text of texts.concat(shortTexts(["a", ".", "\\", "/"], 4)
    .flatMap(underRoots))) {
    for (const anchor of anchors) {
      for (const endpoint of endpoints) {
        const label = [anchor, endpoint, JSON.stringify(text)].join(" ")
        const reading = win32.parse(anchor, endpoint, text)
        assert.equal("success" in reading, grammar[anchor][endpoint].test(text),
          label)
        if ("success" in reading) {
          accepted += 1
          const parts = partsOf(reading.success)
          assert.equal(parts.anchor, anchor, label)
          assert.equal(parts.endpoint, endpoint, label)
          assert.equal(parts.root.length > 0, anchor === "abs", label)
          assert.equal(win32.render(reading.success), text, label)
          assert.deepEqual(win32.parseLenient(anchor, endpoint, text), reading,
            label)
        }
      }
    }
  }
  assert.ok(accepted > 500)
})

const invalidRoot: Fault = { _tag: "InvalidRoot" }
const wrongAnchor = (expected: Anchor): Fault => ({
  _tag: "WrongAnchor", expected,
})
const wrongEndpoint = (expected: Endpoint<"win32">): Fault => ({
  _tag: "WrongEndpoint", expected,
})
const badName = (
  position: number, reason: InvalidSegment<"win32">,
): Fault => ({ _tag: "InvalidName", position, reason })
const forbiddenAt = (position: number, index: number) =>
  badName(position, { _tag: "ForbiddenCharacter", index })
const emptyAt = (position: number) =>
  badName(position, { _tag: "EmptySegment" })
const dotAt = (position: number, text: "." | "..") =>
  badName(position, { _tag: "DotSegment", text })

type Refusal = readonly [Anchor, Endpoint<"win32">, string, Fault]

/** Texts that both readers refuse, for the same reason. */
const refusals: ReadonlyArray<Refusal> = [
  ["abs", "dir", "C:", invalidRoot],
  ["rel", "dir", "C:", invalidRoot],
  ["abs", "file", "C:a", invalidRoot],
  ["rel", "file", "c:a", invalidRoot],
  ["rel", "file", "\\a", invalidRoot],
  ["abs", "dir", "\\", invalidRoot],
  ["abs", "dir", "\\\\", invalidRoot],
  ["abs", "dir", "\\\\server", invalidRoot],
  ["abs", "dir", "\\\\server\\", invalidRoot],
  ["abs", "file", "\\\\server\\docs", invalidRoot],
  ["abs", "dir", "\\\\\\server\\docs\\", invalidRoot],
  ["abs", "dir", "\\\\?\\C:\\", invalidRoot],
  ["abs", "file", "\\\\.\\C:\\a", invalidRoot],
  ["abs", "file", "\\\\s\\pipe\\a", invalidRoot],
  ["abs", "file", "\\\\s\\NUL\\a", invalidRoot],
  ["rel", "file", "C:\\a", wrongAnchor("rel")],
  ["rel", "dir", "\\\\s\\d\\", wrongAnchor("rel")],
  ["abs", "file", "a", wrongAnchor("abs")],
  ["abs", "dir", "", wrongAnchor("abs")],
  ["abs", "file", "C:\\", wrongEndpoint("file")],
  ["rel", "file", "a\\", wrongEndpoint("file")],
  ["rel", "dir", "", wrongEndpoint("dir")],
  ["rel", "file", "", emptyAt(0)],
  ["rel", "file", "..\\a", dotAt(0, "..")],
  ["abs", "dir", "C:\\a\\..\\", dotAt(1, "..")],
  ["rel", "file", "a\\.\\b", dotAt(1, ".")],
  ["rel", "file", "ab:c", forbiddenAt(0, 2)],
  ["abs", "file", "C:\\a\\b?", forbiddenAt(1, 1)],
  ["rel", "file", "a\\nul.txt", badName(1, { _tag: "ReservedName" })],
  ["rel", "file", "a. .", badName(0, {
    _tag: "TrailingDotOrSpace", index: 1,
  })],
  ["abs", "dir", ".\\C:\\", wrongAnchor("abs")],
  ["rel", "dir", ".\\C:\\", dotAt(0, ".")],
]

await test("both readers refuse a bad Windows text for the exact reason",
  () => {
    for (const [anchor, endpoint, text, failure] of refusals) {
      for (const read of [win32.parse, win32.parseLenient]) {
        assert.deepEqual(outcomeOf(read(anchor, endpoint, text)), { failure },
          JSON.stringify([anchor, endpoint, text]))
      }
    }
  })

type Respelling = readonly [Anchor, Endpoint<"win32">, string, string, Fault]

/** Texts that only the lenient reader accepts, and how it reads them. */
const respellings: ReadonlyArray<Respelling> = [
  ["abs", "file", "c:\\a", "C:\\a", invalidRoot],
  ["abs", "file", "C:/a/b", "C:\\a\\b", invalidRoot],
  ["abs", "dir", "z:/", "Z:\\", invalidRoot],
  ["abs", "dir", "C:\\a", "C:\\a\\", wrongEndpoint("dir")],
  ["abs", "file", "C:\\\\a", "C:\\a", emptyAt(0)],
  ["abs", "dir", "//server/docs", "\\\\server\\docs\\", invalidRoot],
  ["abs", "dir", "\\\\server\\docs", "\\\\server\\docs\\", invalidRoot],
  ["abs", "file", "\\\\server\\\\docs\\a", "\\\\server\\docs\\a", invalidRoot],
  ["rel", "file", "a/b", "a\\b", forbiddenAt(0, 1)],
  ["rel", "file", "a\\\\\\b", "a\\b", emptyAt(1)],
  ["rel", "dir", "a", "a\\", wrongEndpoint("dir")],
  ["rel", "dir", ".", ".\\", wrongEndpoint("dir")],
  ["rel", "dir", "./", ".\\", wrongEndpoint("dir")],
  ["rel", "file", ".\\a", "a", dotAt(0, ".")],
  ["rel", "file", "./a", "a", forbiddenAt(0, 1)],
]

await test("only parseLenient accepts the listed Windows spellings", () => {
  for (const [anchor, endpoint, text, out, failure] of respellings) {
    const label = JSON.stringify(text)
    assert.deepEqual(outcomeOf(win32.parse(anchor, endpoint, text)),
      { failure }, label)
    assert.deepEqual(outcomeOf(win32.parseLenient(anchor, endpoint, text)),
      { text: out }, label)
  }
})

await test("win32.parseLenient drops one leading dot and no more", () => {
  for (const [text, failure] of [
    [".\\.\\a", dotAt(0, ".")], ["././a", dotAt(0, ".")],
    [".\\..\\a", dotAt(0, "..")], ["a\\\\.\\b", dotAt(1, ".")],
  ] satisfies Array<[string, Fault]>) {
    assert.deepEqual(outcomeOf(win32.parseLenient("rel", "file", text)),
      { failure }, text)
  }
})

await test("a Windows path of 200,000 names is written and read back", () => {
  const texts = Array<string>(200_000).fill("a").concat("b")
  const text = win32.render(append(drive, directory(texts)))
  const reading = win32.parse("abs", "dir", text)
  assert.ok("success" in reading, "the long text is accepted")
  assert.equal(segmentsOf(reading.success).length, texts.length)
  assert.equal(sameTexts(textsOf(reading.success), texts), true)
  const other = win32.parseLenient("abs", "dir",
    text.replaceAll("\\", "//").replace("C", "c"))
  assert.ok("success" in other, "the long spelling is accepted")
  assert.equal(win32.render(other.success) === text, true)
})
