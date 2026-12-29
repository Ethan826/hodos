import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLenient } from "../../src/format/win32-lenient.ts";
import { parse } from "../../src/format/win32-parse.ts";
import { render } from "../../src/format/win32-render.ts";
import { win32 } from "../domain/fixtures.ts";

await test("Windows root failures precede anchor and endpoint failures", () => {
  for (const text of [
    "/docs",
    "//server/docs",
    "C:",
    "c:\\",
    "\\docs",
    "\\\\?\\C:\\",
    "\\\\.\\C:\\",
    "\\\\s\\PIPE\\a",
  ]) {
    assert.deepEqual(
      parse("rel", "dir", text),
      { _tag: "Failure", failure: { _tag: "InvalidRoot" } },
      text,
    );
  }
});

await test("a share that is no channel keeps its spelling", () => {
  for (const name of ["pipes", "mailslot1", "mailſlot"]) {
    const result = win32.share("Server", name);
    assert.ok("success" in result);
    assert.equal(render(result.success), "\\\\Server\\" + name + "\\");
  }
});

await test("lenient reading cannot create a root from a leading dot", () => {
  for (const text of [".\\C:\\", ".\\\\server\\docs"]) {
    assert.deepEqual(parseLenient("abs", "dir", text), {
      _tag: "Failure",
      failure: { _tag: "WrongAnchor", expected: "abs" },
    });
  }
  assert.deepEqual(parseLenient("rel", "dir", ""), {
    _tag: "Failure",
    failure: { _tag: "WrongEndpoint", expected: "dir" },
  });
});
