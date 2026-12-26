import assert from "node:assert/strict";
import { test } from "node:test";
import { posix } from "../../src/facade/index.ts";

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

await test("a list without holes still reads", () => {
  assert.equal(posix.safeDirectoryFrom(["a", "b"]).success, true);
});
