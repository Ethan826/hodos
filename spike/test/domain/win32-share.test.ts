import assert from "node:assert/strict";
import { test } from "node:test";
import type { InvalidSegment } from "../../src/domain/invalid-segment.ts";
import { win32 } from "./fixtures.ts";

const nameFault = (reason: InvalidSegment<"win32">) => ({
  _tag: "Failure",
  failure: { _tag: "InvalidShareName", reason },
});

await test("share accepts host names and Windows names only", () => {
  for (const [server, share] of [
    ["server", "docs"],
    ["10.0.0.1", "C$"],
    ["a-b_c.example", "a b"],
    ["S", "pipes"],
    ["s", "mailslot1"],
    ["s", "mailſlot"],
    ["s", "IPC"],
    ["s", "IPC$x"],
  ] satisfies Array<[string, string]>) {
    const result = win32.share(server, share);
    assert.ok("success" in result, server);
  }
  for (const server of [
    "",
    ".",
    "?",
    "..",
    "-a",
    "a\\b",
    "a/b",
    "a b",
    "é",
    "a:",
    "a\n",
  ]) {
    assert.deepEqual(
      win32.share(server, "docs"),
      { _tag: "Failure", failure: { _tag: "InvalidServer" } },
      server,
    );
  }
  assert.deepEqual(win32.share("s", ""), nameFault({ _tag: "EmptySegment" }));
  assert.deepEqual(
    win32.share("s", "a\\b"),
    nameFault({ _tag: "ForbiddenCharacter", index: 1 }),
  );
  for (const share of [
    "pipe",
    "PIPE",
    "mailslot",
    "MailSlot",
    "NUL",
    "IPC$",
    "iPc$",
  ]) {
    assert.deepEqual(
      win32.share("s", share),
      nameFault({ _tag: "ReservedName" }),
      share,
    );
  }
});
