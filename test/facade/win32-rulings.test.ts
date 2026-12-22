import assert from "node:assert/strict"
import { test } from "node:test"
import { win32, textOf } from "../../src/facade/index.ts"

await test("Windows root failures precede anchor and endpoint failures", () => {
  for (const text of ["/docs", "//server/docs", "C:", "c:\\", "\\docs",
    "\\\\?\\C:\\", "\\\\.\\C:\\", "\\\\s\\PIPE\\a"]) {
    assert.deepEqual(win32.parse("rel", "dir", text),
      { _tag: "Failure", failure: { _tag: "InvalidRoot" } }, text)
  }
})

await test("share checks its server first and channels use ASCII case", () => {
  assert.deepEqual(win32.share("?", "PIPE"),
    { _tag: "Failure", failure: { _tag: "InvalidServer" } })
  for (const name of ["PIPE", "MailSlot"]) {
    assert.deepEqual(win32.share("server", name), {
      _tag: "Failure",
      failure: { _tag: "InvalidShareName", reason: { _tag: "ReservedName" } },
    })
  }
  for (const name of ["pipes", "mailslot1", "mailſlot"]) {
    const result = win32.share("Server", name)
    assert.ok("success" in result)
    assert.equal(win32.render(result.success), "\\\\Server\\" + name + "\\")
  }
})

await test("Windows names preserve spelling and report UTF-16 indices", () => {
  for (const character of '<>:"/\\|?*') {
    assert.deepEqual(win32.segment("😀" + character), {
      _tag: "Failure", failure: { _tag: "ForbiddenCharacter", index: 2 },
    })
  }
  for (const text of ["COM0", "COM10", "CONIFER", "é", "e\u0301", "A"]) {
    const result = win32.segment(text)
    assert.ok("success" in result, text)
    assert.equal(textOf(result.success), text)
  }
  assert.deepEqual(win32.segment("😀. . "), {
    _tag: "Failure", failure: { _tag: "TrailingDotOrSpace", index: 2 },
  })
})

await test("lenient reading cannot create a root from a leading dot", () => {
  for (const text of [".\\C:\\", ".\\\\server\\docs"]) {
    assert.deepEqual(win32.parseLenient("abs", "dir", text), {
      _tag: "Failure", failure: { _tag: "WrongAnchor", expected: "abs" },
    })
  }
  assert.deepEqual(win32.parseLenient("rel", "dir", ""), {
    _tag: "Failure", failure: { _tag: "WrongEndpoint", expected: "dir" },
  })
})
