import assert from "node:assert/strict";
import { test } from "node:test";
import * as forEffect from "../../src/facade/effect/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/index.ts";
import { posix, win32 } from "../../src/facade/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/index.ts";

// TypeScript refuses the wrong values in this file, so the calls go through
// `Reflect.apply`.

const neverCalled = () => assert.fail("the input's own code ran");

/** Calls a constructor with one value, without a check of its type. */
const make = (constructor: unknown, value: unknown) => (): unknown => {
  assert.ok(typeof constructor === "function");
  return Reflect.apply(constructor, undefined, [value]);
};

const refused = (code: string) => ({
  name: "Error",
  message: "Hodos refused the input: " + code,
  cause: { code },
});

/** Values that a regular expression could read as the text `C`, and others. */
const notLetters: ReadonlyArray<unknown> = [
  "",
  "CC",
  "C:",
  "C:\\",
  "C\n",
  "..",
  "\u212A",
  "\uFF23",
  undefined,
  null,
  7,
  {},
  ["C"],
  new String("C"),
  { toString: () => "C" },
  { toString: neverCalled },
  Object.create(null),
  Symbol("C"),
];

await test("drive takes the 26 capital letters and nothing else", () => {
  const capitals = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const isRefused = (letter: string) => {
    assert.throws(make(win32.drive, letter), refused("InvalidRoot"));
  };
  for (let unit = 0; unit < 0x10000; unit += 1) {
    const letter = String.fromCharCode(unit);
    if (!capitals.includes(letter)) isRefused(letter);
  }
  for (const letter of capitals)
    assert.deepEqual(
      make(win32.drive, letter)(),
      win32.parse("abs", "dir", letter + ":\\"),
    );
});

for (const [index, value] of notLetters.entries()) {
  await test("drive refuses value " + String(index), () => {
    for (const { drive } of [
      win32,
      forEffect.win32,
      forFpTs.win32,
      forNeverthrow.win32,
    ])
      assert.throws(make(drive, value), refused("InvalidRoot"));
  });
}

/** Values with a length, an iterator or names inside, and no array. */
const name = posix.segment("a");
const notLists: ReadonlyArray<unknown> = [
  "ab",
  undefined,
  null,
  1,
  {},
  name,
  { length: 1, 0: name },
  new Set([name]),
];

for (const [index, value] of notLists.entries()) {
  await test("directory refuses value " + String(index) + ", no list", () => {
    for (const module of [
      posix,
      win32,
      forEffect.url,
      forFpTs.native,
      forNeverthrow.posixPaths,
    ])
      assert.throws(make(module.directory, value), refused("NotAList"));
  });
}
