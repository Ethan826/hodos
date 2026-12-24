import assert from "node:assert/strict";
import { test } from "node:test";
import type { AnyPath, Target } from "../../src/facade/index.ts";
import {
  anchorOf,
  append,
  endpointOf,
  equals,
  posix,
  segmentsOf,
  targetOf,
  textOf,
  url,
  win32,
} from "../../src/facade/index.ts";

// One or two plain examples of each public function, from end to end. The
// rules themselves are tested in the layer that holds them.

/** What the public inspectors say about a path. */
const readingOf = <T extends Target>(path: AnyPath<T>) => ({
  target: targetOf(path),
  anchor: anchorOf(path),
  endpoint: endpointOf(path),
  texts: segmentsOf(path).map(textOf),
});

await test("posix makes and writes paths", () => {
  const directory = posix.directory(["a", "b"].map(posix.segment));
  const file = posix.file(posix.segment("f"));
  assert.equal(posix.render(posix.empty), "./");
  assert.equal(posix.render(posix.root), "/");
  assert.equal(posix.render(directory), "a/b/");
  assert.equal(posix.render(append(posix.root, file)), "/f");
  assert.equal(posix.render(append(file)(directory)), "a/b/f");
  const made = posix.safeDirectoryFrom(["a", "b"]);
  assert.ok(made.success);
  assert.equal(targetOf(made.data), "posix");
  assert.equal(posix.render(made.data), "a/b/");
});

await test("url makes and writes paths", () => {
  const directory = url.directory(["a", "b"].map(url.segment));
  const file = url.file(url.segment("A?B#C"));
  assert.equal(url.render(url.empty), "./");
  assert.equal(url.render(directory), "a/b/");
  assert.equal(url.render(append(url.root, file)), "/A%3FB%23C");
  const made = url.safeDirectoryFrom(["a", "b"]);
  assert.ok(made.success);
  assert.equal(url.render(made.data), "a/b/");
});

await test("win32 makes and writes paths", () => {
  const directory = win32.directory(["a", "b"].map(win32.segment));
  const file = win32.file(win32.segment("a b.txt"));
  assert.equal(win32.render(win32.empty), ".\\");
  assert.equal(win32.render(directory), "a\\b\\");
  assert.equal(win32.render(append(win32.drive("C"), file)), "C:\\a b.txt");
  const shared = win32.safeShare("server", "docs");
  assert.ok(shared.success);
  assert.equal(win32.render(shared.data), "\\\\server\\docs\\");
  const made = win32.safeDirectoryFrom(["a", "b"]);
  assert.ok(made.success);
  assert.equal(targetOf(made.data), "win32");
  assert.equal(win32.render(made.data), "a\\b\\");
});

await test("the inspectors read the parts of a path", () => {
  const onRoot = append(url.root, url.directory(["a", "b"].map(url.segment)));
  assert.deepEqual(readingOf(onRoot), {
    target: "url",
    anchor: "abs",
    endpoint: "trailingSlash",
    texts: ["a", "b"],
  });
  assert.deepEqual(readingOf(win32.file(win32.segment("a"))), {
    target: "win32",
    anchor: "rel",
    endpoint: "file",
    texts: ["a"],
  });
});

await test("equals compares two paths", () => {
  const onDrive = append(win32.drive("C"), win32.file(win32.segment("a")));
  const same = append(win32.drive("C"), win32.file(win32.segment("a")));
  const other = append(win32.drive("D"), win32.file(win32.segment("a")));
  assert.equal(equals(onDrive, same), true);
  assert.equal(equals(onDrive, other), false);
});

await test("fromWin32 gives the POSIX path of a relative Windows path", () => {
  const directory = win32.directory(["a", "b"].map(win32.segment));
  const file = append(directory, win32.file(win32.segment("f.ts")));
  assert.equal(posix.render(posix.fromWin32(file)), "a/b/f.ts");
  assert.equal(posix.render(posix.fromWin32(win32.empty)), "./");
  assert.deepEqual(readingOf(posix.fromWin32(file)), {
    target: "posix",
    anchor: "rel",
    endpoint: "file",
    texts: ["a", "b", "f.ts"],
  });
});

await test("each segment follows the rules of its own target", () => {
  const onPosix = posix.safeSegment("a\\b");
  assert.ok(onPosix.success);
  assert.equal(textOf(onPosix.data), "a\\b");
  const inUrl = url.safeSegment("NUL");
  assert.ok(inUrl.success);
  assert.equal(textOf(inUrl.data), "NUL");
});

await test("the constructors refuse a text with its reason", () => {
  assert.deepEqual(posix.safeSegment("a/b"), {
    success: false,
    error: { code: "ForbiddenCharacter", index: 1 },
  });
  assert.deepEqual(url.safeSegment("a\\b"), {
    success: false,
    error: { code: "ForbiddenCharacter", index: 1 },
  });
  assert.deepEqual(win32.safeSegment("NUL"), {
    success: false,
    error: { code: "ReservedName" },
  });
  assert.deepEqual(posix.safeDirectoryFrom(["srv", "a/b", "..", ""]), {
    success: false,
    error: {
      code: "InvalidName",
      position: 1,
      reason: { code: "ForbiddenCharacter", index: 1 },
    },
  });
  assert.deepEqual(win32.safeShare("?", "PIPE"), {
    success: false,
    error: { code: "InvalidServer" },
  });
});

await test("posix reads strictly with parse and loosely with parseLenient", () => {
  const strict = posix.safeParse("abs", "file", "/a/b");
  assert.ok(strict.success);
  assert.deepEqual(readingOf(strict.data), {
    target: "posix",
    anchor: "abs",
    endpoint: "file",
    texts: ["a", "b"],
  });
  assert.deepEqual(posix.safeParse("rel", "file", "src//lib"), {
    success: false,
    error: {
      code: "InvalidName",
      position: 1,
      reason: { code: "EmptySegment" },
    },
  });
  const lenient = posix.safeParseLenient("rel", "file", "src//lib");
  assert.ok(lenient.success);
  assert.equal(posix.render(lenient.data), "src/lib");
});

await test("url reads strictly with parse and loosely with parseLenient", () => {
  const strict = url.safeParse("abs", "noTrailingSlash", "/A%3FB%23C");
  assert.ok(strict.success);
  assert.deepEqual(readingOf(strict.data), {
    target: "url",
    anchor: "abs",
    endpoint: "noTrailingSlash",
    texts: ["A?B#C"],
  });
  assert.deepEqual(url.safeParse("rel", "noTrailingSlash", "%41"), {
    success: false,
    error: { code: "InvalidEncoding", position: 0 },
  });
  const lenient = url.safeParseLenient("rel", "noTrailingSlash", "%41");
  assert.ok(lenient.success);
  assert.equal(url.render(lenient.data), "A");
});

await test("win32 reads strictly with parse and loosely with parseLenient", () => {
  const strict = win32.safeParse("abs", "file", "C:\\a\\b");
  assert.ok(strict.success);
  assert.deepEqual(readingOf(strict.data), {
    target: "win32",
    anchor: "abs",
    endpoint: "file",
    texts: ["a", "b"],
  });
  assert.deepEqual(win32.safeParse("abs", "file", "C:/a/b"), {
    success: false,
    error: { code: "InvalidRoot" },
  });
  const lenient = win32.safeParseLenient("abs", "file", "C:/a/b");
  assert.ok(lenient.success);
  assert.equal(win32.render(lenient.data), "C:\\a\\b");
});
