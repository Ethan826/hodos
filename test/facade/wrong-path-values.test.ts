import assert from "node:assert/strict";
import { test } from "node:test";
import * as forEffect from "../../src/facade/effect/index.ts";
import { append, posix, posixPaths, win32 } from "../../src/facade/index.ts";

// TypeScript refuses every call in this file. A program can still make one
// with a value of type `any`, as test/facade/not-text.test.ts explains, so the
// calls go through `Reflect.apply`.
//
// A value that is not a path of the function's own kind is the failure
// `NotAPath`. A safe form returns it, and a
// plain form throws an Error with it as the cause. It is never a TypeError
// about `undefined`, and never a text.

/** The code of the failure that a plain form throws. */
const thrownCode = (call: () => unknown): unknown => {
  const codes: Array<unknown> = [];
  assert.throws(call, (error: unknown) => {
    const cause: unknown = Reflect.get(Object(error), "cause");
    codes.push(Reflect.get(Object(cause), "code"));
    return true;
  });
  return codes[0];
};

const posixFolder = append(posix.root, posix.directoryFrom(["a"]));
const windowsFolder = win32.directoryFrom(["x"]);
const posixFile = posix.file(posix.segment("a"));

/** A copy without the private symbol that identifies the original path. */
const withoutItsKey: unknown = structuredClone(posixFolder);

await test("render refuses a value that has lost its private key", () => {
  const write = (): unknown =>
    Reflect.apply(posix.render, undefined, [withoutItsKey]);
  assert.equal(thrownCode(write), "NotAPath");
});

await test("append refuses a child that has lost its private key", () => {
  const join = (): unknown =>
    Reflect.apply(append, undefined, [posix.root, withoutItsKey]);
  assert.equal(thrownCode(join), "NotAPath");
});

await test("win32.render refuses a POSIX path", () => {
  // 1.0.1 returned `\a\`, a path from the root of the current drive,
  // which the Windows reader itself refuses as an incomplete root.
  const write = (): unknown =>
    Reflect.apply(win32.render, undefined, [posixFolder]);
  assert.equal(thrownCode(write), "NotAPath");
});

await test("append refuses a child of another target", () => {
  const join = (): unknown =>
    Reflect.apply(append, undefined, [posix.root, windowsFolder]);
  assert.equal(thrownCode(join), "NotAPath");
});

await test("append refuses a file as its base", () => {
  const join = (): unknown =>
    Reflect.apply(append, undefined, [posixFile, posix.empty]);
  assert.equal(thrownCode(join), "NotAPath");
});

await test("append refuses an absolute path as its child", () => {
  const join = (): unknown =>
    Reflect.apply(append, undefined, [posixFolder, posixFolder]);
  assert.equal(thrownCode(join), "NotAPath");
});

await test("a safe form returns the failure and does not throw", () => {
  const written: unknown = Reflect.apply(posixPaths.safeRender, undefined, [
    "a/b",
  ]);
  assert.deepEqual(written, { success: false, error: { code: "NotAPath" } });
});

await test("a path of another kind says what was expected", () => {
  const written: unknown = Reflect.apply(posixPaths.safeRender, undefined, [
    posixFolder,
  ]);
  assert.deepEqual(written, {
    success: false,
    error: { code: "NotAPath", expected: { target: "native" } },
  });
});

await test("changing a returned failure cannot change later failures", () => {
  const refuse = (): unknown =>
    Reflect.apply(posixPaths.safeRender, undefined, [posixFolder]);
  const written = refuse();
  assert.ok(typeof written === "object" && written !== null);
  const error: unknown = Reflect.get(written, "error");
  assert.ok(typeof error === "object" && error !== null);
  const expected: unknown = Reflect.get(error, "expected");
  assert.ok(typeof expected === "object" && expected !== null);
  Reflect.set(expected, "target", "posix");
  assert.deepEqual(refuse(), {
    success: false,
    error: { code: "NotAPath", expected: { target: "native" } },
  });
});

await test("changing an Effect failure cannot change later failures", () => {
  const refuse = (): unknown =>
    Reflect.apply(forEffect.posixPaths.render, undefined, [posixFolder]);
  const written = refuse();
  assert.ok(typeof written === "object" && written !== null);
  const failure: unknown = Reflect.get(written, "failure");
  assert.ok(typeof failure === "object" && failure !== null);
  const expected: unknown = Reflect.get(failure, "expected");
  assert.ok(typeof expected === "object" && expected !== null);
  Reflect.set(expected, "target", "posix");
  const next = refuse();
  assert.ok(typeof next === "object" && next !== null);
  assert.deepEqual(Reflect.get(next, "failure"), {
    _tag: "NotAPath",
    expected: { target: "native" },
  });
});
