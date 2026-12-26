import assert from "node:assert/strict";
import { test } from "node:test";
import { posix } from "../../src/facade/index.ts";

// `uploadSegment` refuses any character with the Unicode property White_Space
// at either end of a name, and a run of three or more anywhere. One or two
// inside a name pass, because people type two by accident. Chromium treats
// white space at the ends as illegal, and Firefox collapses runs.

const accepted = (text: string) => posix.safeUploadSegment(text).success;

await test("white space at either end is refused", () => {
  const names = [
    ...["a\u00a0", "\u00a0a", "a\u3000", "\u3000a", "a\u2003"],
    ...["a\u00a0\u00a0", "\u00a0\u00a0a", "a\u3000\u3000"],
  ];
  assert.deepEqual(names.filter(accepted), []);
});

await test("three white spaces in a row inside a name are refused", () => {
  const names = [
    `invoice.pdf${" ".repeat(60)}.exe`,
    "a   b",
    "a \u00a0 b",
    "a\u3000\u3000\u3000b",
  ];
  assert.deepEqual(names.filter(accepted), []);
});

await test("one or two spaces inside a name still pass", () => {
  const names = [
    ...["my report.pdf", "a b c", "a\u00a0b"],
    ...["Invoice  2026.pdf", "a \u00a0b", "a\u3000\u3000b", "a  b  c"],
  ];
  assert.deepEqual(names.filter(accepted), names);
});
