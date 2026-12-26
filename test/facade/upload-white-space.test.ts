import assert from "node:assert/strict";
import { test } from "node:test";
import { posix } from "../../src/facade/index.ts";

// Decision 64 of 2026-12-25: `uploadSegment` refuses any character with the
// Unicode property White_Space at either end of a name, and a run of more than
// one such character anywhere. One space inside a name passes. Chromium treats
// white space at the ends as illegal, and Firefox collapses runs.

const accepted = (text: string) => posix.safeUploadSegment(text).success;

await test("white space at either end is refused", () => {
  const names = ["a\u00a0", "\u00a0a", "a\u3000", "\u3000a", "a\u2003"];
  assert.deepEqual(names.filter(accepted), []);
});

await test("a run of white space inside a name is refused", () => {
  const names = [
    `invoice.pdf${" ".repeat(60)}.exe`,
    "a  b",
    "a \u00a0b",
    "a\u3000\u3000b",
  ];
  assert.deepEqual(names.filter(accepted), []);
});

await test("one space inside a name still passes", () => {
  const names = ["my report.pdf", "a b c", "a\u00a0b"];
  assert.deepEqual(names.filter(accepted), names);
});
