import assert from "node:assert/strict";
import { test } from "node:test";
import { posixPaths, win32 } from "../../src/facade/index.ts";

/**
 * On Node 24 the Unicode version of the trailing-name pattern can exhaust
 * the stack on this run when the input includes a character above U+00FF.
 */
const run = ". ".repeat(5_000_000);
const trailing = { code: "TrailingDotOrSpace", index: 1 };
const invalidName = { code: "InvalidName", position: 0, reason: trailing };
const readers = [
  { name: "win32.safeSegment", read: win32.safeSegment, expected: trailing },
  {
    name: "NativePaths.safeSegment",
    read: posixPaths.safeSegment,
    expected: trailing,
  },
  {
    name: "win32.safeShare",
    read: (text: string) => win32.safeShare("server", text),
    expected: { code: "InvalidShareName", reason: trailing },
  },
  {
    name: "win32.safeParse",
    read: (text: string) => win32.safeParse("rel", "file", text),
    expected: invalidName,
  },
  {
    name: "win32.safeParseLenient",
    read: (text: string) => win32.safeParseLenient("rel", "file", text),
    expected: invalidName,
  },
];

for (const { name, read, expected } of readers) {
  await test(`${name} answers for a very long run of dots and spaces`, () => {
    const admitted = read("\u8acb" + run + "b");
    assert.ok(admitted.success);
    const refused = read("\u8acb" + run);
    assert.ok(!refused.success);
    assert.deepEqual(refused.error, expected);
  });
}
