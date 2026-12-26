import assert from "node:assert/strict";
import { test } from "node:test";
import { posix, segmentsOf, textOf } from "../../src/facade/index.ts";

// A list with a hole is refused as `NotAList`, before it is walked. 1.0.0
// skipped the holes, so `new Array(3)` gave the empty directory. The time for
// a long list of holes has its own test, tools/gates/sparse-list-time.test.ts.

await test("safeDirectoryFrom refuses a list with a hole", () => {
  const texts: Array<string> = ["a", "b", "c"];
  Reflect.deleteProperty(texts, "1");
  assert.deepEqual(posix.safeDirectoryFrom(texts), {
    success: false,
    error: { code: "NotAList" },
  });
});

await test("safeDirectoryFrom refuses a list of holes only", () => {
  const texts = new Array<string>(3);
  assert.deepEqual(posix.safeDirectoryFrom(texts), {
    success: false,
    error: { code: "NotAList" },
  });
});

await test("a property beside the texts does not hide a hole", () => {
  const texts: Array<string> = ["a", "b", "c"];
  Reflect.deleteProperty(texts, "1");
  assert.deepEqual(posix.safeDirectoryFrom(Object.assign(texts, { d: "d" })), {
    success: false,
    error: { code: "NotAList" },
  });
});

/** Two texts, with something more that a list does not need. */
const complete: ReadonlyArray<
  readonly [name: string, texts: ReadonlyArray<string>]
> = [
  ["nothing more", ["a", "b"]],
  ["an added property", Object.assign(["a", "b"], { extra: "c" })],
  // The greatest index is one less, so this is a property like any other.
  ["the number 2 ** 32 - 1", Object.assign(["a", "b"], { 4294967295: "c" })],
  ["a symbol", Object.assign(["a", "b"], { [Symbol("extra")]: "c" })],
  ["a hidden property", Object.defineProperty(["a", "b"], "c", { value: "c" })],
  [
    "a hidden text",
    Object.defineProperty(["a", "b"], 0, { enumerable: false }),
  ],
  ["the match of a pattern", /a(?= (b))/u.exec("a b") ?? []],
];

for (const [name, texts] of complete) {
  await test("a list without holes reads, with " + name, () => {
    const result = posix.safeDirectoryFrom(texts);
    assert.ok(result.success);
    assert.deepEqual(segmentsOf(result.data).map(textOf), ["a", "b"]);
  });
}
