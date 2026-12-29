import assert from "node:assert/strict";
import { test } from "node:test";
import { append, posix, url, win32 } from "../../src/facade/index.ts";
import { workOf } from "./list-passes.fixtures.ts";

const size = 1000;
const texts = Array.from({ length: size }, () => "abc");
const unfrozen = texts.slice();
const one = posix.directoryFrom(["abc"]);
const many = posix.directoryFrom(texts);
const names = texts.map(posix.segment);
const windows = win32.directoryFrom(texts);
const web = url.directoryFrom(texts);
const slashes = texts.join("/") + "/";
const backslashes = texts.join("\\") + "\\";

/**
 * Each count is that of 1.0.1, except that `directory` had 5. Since 1.1.0 it
 * also checks that every item is a name. A change may lower a count but not
 * raise it.
 */
const calls: ReadonlyArray<readonly [string, number, () => unknown]> = [
  ["append(many, one)", 3, () => append(many, one)],
  ["append(one, many)", 2, () => append(one, many)],
  ["directory", 6, () => posix.directory(names)],
  ["directoryFrom", 9, () => posix.directoryFrom(texts)],
  ["posix.parse", 8, () => posix.parse("rel", "dir", slashes)],
  ["win32.parse", 8, () => win32.parse("rel", "dir", backslashes)],
  ["url.parse", 8, () => url.parse("rel", "trailingSlash", slashes)],
  ["posix.render", 3, () => posix.render(many)],
  ["win32.render", 3, () => win32.render(windows)],
  ["url.render", 3, () => url.render(web)],
];

for (const [name, most, call] of calls) {
  await test(name + " goes over its list no more often than before", () => {
    const { passes, patterns } = workOf(size, call);
    assert.ok(passes > 0, "the count saw no list");
    assert.ok(passes <= most, `${String(passes)} passes, not ${String(most)}`);
    assert.equal(patterns, 0);
  });
}

await test("checking a name compiles no pattern", () => {
  const checks = [
    () => posix.segment("photo.jpg"),
    () => win32.segment("photo.jpg"),
    () => url.segment("photo.jpg"),
    () => posix.safeUploadSegment("holiday photo.jpg"),
    () => posix.safeUploadSegment("\u0645\u06cc\u200c\u0631\u0648\u062f"),
  ];
  for (const check of checks) assert.equal(workOf(size, check).patterns, 0);
});

/** Ways to go over a list or compile a pattern, with the counts of each. */
const examples: ReadonlyArray<
  readonly [string, number, number, () => unknown]
> = [
  ["a length", 0, 0, () => texts.at(texts.length - 1)],
  ["a short list", 0, 0, () => ["a", "b"].map(posix.segment)],
  ["a pattern literal", 0, 0, () => /[ab]/u.test("a")],
  ["a spread", 1, 0, () => [...texts]],
  ["three spreads", 3, 0, () => [...[...[...texts]]]],
  ["a slice", 1, 0, () => texts.slice()],
  ["a map", 1, 0, () => texts.map(String)],
  ["Array.from", 1, 0, () => Array.from(texts)],
  ["Array.from a length", 1, 0, () => Array.from({ length: size })],
  ["a freeze", 1, 0, () => Object.freeze(unfrozen)],
  ["property names", 1, 0, () => Object.getOwnPropertyNames(texts)],
  ["a new pattern", 0, 1, () => new RegExp("[ab]", "u").test("a")],
  ["a pattern without new", 0, 1, () => RegExp("[ab]", "u").test("a")],
];

for (const [name, passes, patterns, call] of examples) {
  await test("the count of " + name + " is exact", () => {
    assert.deepEqual(workOf(size, call), { passes, patterns });
  });
}

await test("counting leaves the built-in functions as they were", () => {
  const before = [Array.from, Object.freeze, RegExp, texts.map];
  workOf(size, () => undefined);
  const after = [Array.from, Object.freeze, RegExp, texts.map];
  assert.ok(before.every((original, index) => original === after[index]));
});

await test("counting restores built-in functions if the call throws", () => {
  const original = Object.freeze;
  const error = new Error("workload failed");
  const fail = () => {
    assert.fail(error);
  };
  assert.throws(() => workOf(size, fail), { cause: error });
  assert.equal(Object.freeze, original);
});
