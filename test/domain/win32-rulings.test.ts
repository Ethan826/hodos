import assert from "node:assert/strict";
import { test } from "node:test";
import { textOf } from "../../src/domain/segment.ts";
import { win32 } from "./fixtures.ts";

await test("share checks its server first and channels use ASCII case", () => {
  assert.deepEqual(win32.share("?", "PIPE"), {
    _tag: "Failure",
    failure: { _tag: "InvalidServer" },
  });
  for (const name of ["PIPE", "MailSlot"]) {
    assert.deepEqual(win32.share("server", name), {
      _tag: "Failure",
      failure: { _tag: "InvalidShareName", reason: { _tag: "ReservedName" } },
    });
  }
  for (const name of ["pipes", "mailslot1", "mailſlot"]) {
    const result = win32.share("Server", name);
    assert.ok("success" in result);
  }
});

await test("Windows names preserve spelling and report UTF-16 indices", () => {
  for (const character of '<>:"/\\|?*') {
    assert.deepEqual(win32.segment("😀" + character), {
      _tag: "Failure",
      failure: { _tag: "ForbiddenCharacter", index: 2 },
    });
  }
  for (const text of ["COM0", "COM10", "CONIFER", "é", "e\u0301", "A"]) {
    const result = win32.segment(text);
    assert.ok("success" in result, text);
    assert.equal(textOf(result.success), text);
  }
  assert.deepEqual(win32.segment("😀. . "), {
    _tag: "Failure",
    failure: { _tag: "TrailingDotOrSpace", index: 2 },
  });
});
