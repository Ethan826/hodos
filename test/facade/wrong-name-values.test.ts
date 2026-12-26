import assert from "node:assert/strict";
import { test } from "node:test";
import { posix, win32 } from "../../src/facade/index.ts";

// TypeScript refuses every call in this file, so the calls go through
// `Reflect.apply`. A value that is not a checked name is `NotAName`, one that
// is not a checked extension is `NotAnExtension`, and a wrong drive letter is
// `InvalidRoot`. These functions have no safe form, so each throws an Error
// with the failure as its cause.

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

await test("withExtension refuses a text in place of an extension", () => {
  // 1.0.1 wrote the name `report.undefined`.
  const add: unknown = Reflect.apply(posix.withExtension, undefined, ["json"]);
  const extend = (): unknown =>
    typeof add === "function"
      ? Reflect.apply(add, undefined, [posix.segment("report")])
      : assert.fail("withExtension gave no function");
  const code = thrownCode(() => (extend(), undefined));
  assert.equal(code, "NotAnExtension");
});

await test("file refuses a text in place of a name", () => {
  const make = (): unknown => Reflect.apply(posix.file, undefined, ["../etc"]);
  assert.equal(thrownCode(make), "NotAName");
});

await test("directory refuses a name of another target", () => {
  const names = [win32.segment("a")];
  const make = (): unknown =>
    Reflect.apply(posix.directory, undefined, [names]);
  assert.equal(thrownCode(make), "NotAName");
});

for (const letter of ["c", "..", "", 7, undefined]) {
  await test(`drive refuses ${String(letter)}, no capital letter`, () => {
    // In 1.0.1 `drive("c")` rendered `c:\`, which `win32.parse` refuses.
    const make = (): unknown => Reflect.apply(win32.drive, undefined, [letter]);
    assert.equal(thrownCode(make), "InvalidRoot");
  });
}
