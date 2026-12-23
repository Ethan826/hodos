import assert from "node:assert/strict"
import { test } from "node:test"
import type { AnyPath, Target } from "../../src/facade/index.ts"
import {
  anchorOf, append, endpointOf, equals, posix, segmentsOf, targetOf, textOf,
  url, win32,
} from "../../src/facade/index.ts"
import { name, names } from "../domain/fixtures.ts"

// One or two plain examples of each public function, from end to end. The
// rules themselves are tested in the layer that holds them.

/** What the public inspectors say about a path. */
const readingOf = <T extends Target>(path: AnyPath<T>) => ({
  target: targetOf(path),
  anchor: anchorOf(path),
  endpoint: endpointOf(path),
  texts: segmentsOf(path).map(textOf),
})

await test("posix makes and writes paths", () => {
  const directory = posix.directory(names(posix, ["a", "b"]))
  const file = posix.file(name(posix, "f"))
  assert.equal(posix.render(posix.empty), "./")
  assert.equal(posix.render(posix.root), "/")
  assert.equal(posix.render(directory), "a/b/")
  assert.equal(posix.render(append(posix.root, file)), "/f")
  assert.equal(posix.render(append(file)(directory)), "a/b/f")
  const made = posix.directoryFrom(["a", "b"])
  assert.ok("success" in made)
  assert.equal(targetOf(made.success), "posix")
  assert.equal(posix.render(made.success), "a/b/")
})

await test("url makes and writes paths", () => {
  const directory = url.directory(names(url, ["a", "b"]))
  const file = url.file(name(url, "A?B#C"))
  assert.equal(url.render(url.empty), "./")
  assert.equal(url.render(directory), "a/b/")
  assert.equal(url.render(append(url.root, file)), "/A%3FB%23C")
  const made = url.directoryFrom(["a", "b"])
  assert.ok("success" in made)
  assert.equal(url.render(made.success), "a/b/")
})

await test("win32 makes and writes paths", () => {
  const directory = win32.directory(names(win32, ["a", "b"]))
  const file = win32.file(name(win32, "a b.txt"))
  assert.equal(win32.render(win32.empty), ".\\")
  assert.equal(win32.render(directory), "a\\b\\")
  assert.equal(win32.render(append(win32.drive("C"), file)), "C:\\a b.txt")
  const shared = win32.share("server", "docs")
  assert.ok("success" in shared)
  assert.equal(win32.render(shared.success), "\\\\server\\docs\\")
  const made = win32.directoryFrom(["a", "b"])
  assert.ok("success" in made)
  assert.equal(targetOf(made.success), "win32")
  assert.equal(win32.render(made.success), "a\\b\\")
})

await test("the inspectors read the parts of a path", () => {
  const onRoot = append(url.root, url.directory(names(url, ["a", "b"])))
  assert.deepEqual(readingOf(onRoot), {
    target: "url", anchor: "abs", endpoint: "trailingSlash",
    texts: ["a", "b"],
  })
  assert.deepEqual(readingOf(win32.file(name(win32, "a"))), {
    target: "win32", anchor: "rel", endpoint: "file", texts: ["a"],
  })
})

await test("equals compares two paths", () => {
  const onDrive = append(win32.drive("C"), win32.file(name(win32, "a")))
  const same = append(win32.drive("C"), win32.file(name(win32, "a")))
  const other = append(win32.drive("D"), win32.file(name(win32, "a")))
  assert.equal(equals(onDrive, same), true)
  assert.equal(equals(onDrive, other), false)
})

await test("fromWin32 gives the POSIX path of a relative Windows path", () => {
  const directory = win32.directory(names(win32, ["a", "b"]))
  const file = append(directory, win32.file(name(win32, "f.ts")))
  assert.equal(posix.render(posix.fromWin32(file)), "a/b/f.ts")
  assert.equal(posix.render(posix.fromWin32(win32.empty)), "./")
  assert.deepEqual(readingOf(posix.fromWin32(file)), {
    target: "posix", anchor: "rel", endpoint: "file", texts: ["a", "b", "f.ts"],
  })
})

await test("each segment follows the rules of its own target", () => {
  const onPosix = posix.segment("a\\b")
  assert.ok("success" in onPosix)
  assert.equal(textOf(onPosix.success), "a\\b")
  const inUrl = url.segment("NUL")
  assert.ok("success" in inUrl)
  assert.equal(textOf(inUrl.success), "NUL")
})

await test("the constructors refuse a text with its reason", () => {
  assert.deepEqual(posix.segment("a/b"), {
    _tag: "Failure", failure: { _tag: "ForbiddenCharacter", index: 1 },
  })
  assert.deepEqual(url.segment("a\\b"), {
    _tag: "Failure", failure: { _tag: "ForbiddenCharacter", index: 1 },
  })
  assert.deepEqual(win32.segment("NUL"), {
    _tag: "Failure", failure: { _tag: "ReservedName" },
  })
  assert.deepEqual(posix.directoryFrom(["srv", "a/b", "..", ""]), {
    _tag: "Failure", failure: {
      position: 1, reason: { _tag: "ForbiddenCharacter", index: 1 },
    },
  })
  assert.deepEqual(win32.share("?", "PIPE"),
    { _tag: "Failure", failure: { _tag: "InvalidServer" } })
})

await test("posix reads strictly with parse and loosely with parseLenient",
  () => {
    const strict = posix.parse("abs", "file", "/a/b")
    assert.ok("success" in strict)
    assert.deepEqual(readingOf(strict.success), {
      target: "posix", anchor: "abs", endpoint: "file", texts: ["a", "b"],
    })
    assert.deepEqual(posix.parse("rel", "file", "src//lib"), {
      _tag: "Failure", failure: {
        _tag: "InvalidName", position: 1, reason: { _tag: "EmptySegment" },
      },
    })
    const lenient = posix.parseLenient("rel", "file", "src//lib")
    assert.ok("success" in lenient)
    assert.equal(posix.render(lenient.success), "src/lib")
  })

await test("url reads strictly with parse and loosely with parseLenient",
  () => {
    const strict = url.parse("abs", "noTrailingSlash", "/A%3FB%23C")
    assert.ok("success" in strict)
    assert.deepEqual(readingOf(strict.success), {
      target: "url", anchor: "abs", endpoint: "noTrailingSlash",
      texts: ["A?B#C"],
    })
    assert.deepEqual(url.parse("rel", "noTrailingSlash", "%41"), {
      _tag: "Failure", failure: { _tag: "InvalidEncoding", position: 0 },
    })
    const lenient = url.parseLenient("rel", "noTrailingSlash", "%41")
    assert.ok("success" in lenient)
    assert.equal(url.render(lenient.success), "A")
  })

await test("win32 reads strictly with parse and loosely with parseLenient",
  () => {
    const strict = win32.parse("abs", "file", "C:\\a\\b")
    assert.ok("success" in strict)
    assert.deepEqual(readingOf(strict.success), {
      target: "win32", anchor: "abs", endpoint: "file", texts: ["a", "b"],
    })
    assert.deepEqual(win32.parse("abs", "file", "C:/a/b"),
      { _tag: "Failure", failure: { _tag: "InvalidRoot" } })
    const lenient = win32.parseLenient("abs", "file", "C:/a/b")
    assert.ok("success" in lenient)
    assert.equal(win32.render(lenient.success), "C:\\a\\b")
  })
