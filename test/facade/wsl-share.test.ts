import assert from "node:assert/strict";
import { test } from "node:test";
import { append, equals, win32, win32Paths } from "../../src/facade/index.ts";

/** The server of the files of a Linux distribution, in several cases. */
const servers = ["wsl$", "WSL$", "Wsl$", "wSl$"];

/** Texts that look like the root of a distribution or name a device. */
const refused = [
  "\\\\?\\C:\\a\\",
  "\\\\?\\UNC\\wsl$\\Ubuntu\\",
  "\\\\.\\COM1\\a\\",
  "\\\\$\\a\\b\\",
  "\\\\wsl$$\\a\\",
  "\\\\xwsl$\\a\\",
  "\\\\wsl$x\\a\\",
  "\\\\wsl$.localhost\\a\\",
  "\\\\ws$\\a\\",
  "\\\\server$\\a\\",
  "\\\\wſl$\\a\\",
  "\\\\wsl＄\\a\\",
  "\\\\wsl$\\",
  "\\\\wsl$",
  "\\\\wsl$\\IPC$\\",
];

const directory = win32.parse("rel", "dir", "home\\ada\\");
const file = win32.parse("rel", "file", "notes.txt");

await test("the WSL share root reads as a share", () => {
  for (const text of [
    "\\\\wsl$\\Ubuntu\\home\\",
    "\\\\WSL$\\Debian\\",
    "\\\\wsl$\\Ubuntu-22.04\\",
  ]) {
    const read = win32.safeParse("abs", "dir", text);
    assert.ok(read.success, text);
    assert.equal(win32.render(read.data), text);
    const native = win32Paths.safeParse("abs", "dir", text);
    assert.ok(native.success, text);
    assert.deepEqual(win32Paths.safeRender(native.data), {
      success: true,
      data: text,
    });
  }
});

await test("the lenient readers accept slashes and an open end", () => {
  const written = "\\\\wsl$\\Ubuntu\\home\\";
  const texts = ["//wsl$/Ubuntu//home", "\\\\wsl$\\Ubuntu\\home"];
  for (const text of texts) {
    const read = win32.safeParseLenient("abs", "dir", text);
    assert.ok(read.success, text);
    assert.equal(win32.render(read.data), written);
    const native = win32Paths.safeParseLenient("abs", "dir", text);
    assert.ok(native.success, text);
    assert.deepEqual(win32Paths.safeRender(native.data), {
      success: true,
      data: written,
    });
  }
});

await test("the device namespaces and near misses stay refused", () => {
  for (const text of refused) {
    for (const paths of [win32, win32Paths]) {
      for (const read of [
        paths.safeParse("abs", "dir", text),
        paths.safeParseLenient("abs", "dir", text),
      ]) {
        const expected = { success: false, error: { code: "InvalidRoot" } };
        assert.deepEqual(read, expected, text);
      }
    }
  }
});

await test("a WSL share keeps its letters through every operation", () => {
  for (const server of servers) {
    const root = win32.share(server, "Ubuntu");
    const expected = { kind: "share", server, share: "Ubuntu" };
    const path = append(append(root, directory), file);
    const text = `\\\\${server}\\Ubuntu\\home\\ada\\notes.txt`;
    assert.deepEqual(win32.rootOf(path), expected);
    assert.equal(win32.render(path), text);
    assert.ok(equals(win32.parse("abs", "file", text), path));
  }
});

await test("equality keeps the letter case of a WSL server", () => {
  for (const [index, first] of servers.entries()) {
    for (const [other, second] of servers.entries()) {
      const root = win32.share(first, "Ubuntu");
      const otherRoot = win32.share(second, "Ubuntu");
      const roots: readonly [typeof root, typeof otherRoot] = [root, otherRoot];
      assert.equal(equals(...roots), index === other, first + second);
    }
  }
});
