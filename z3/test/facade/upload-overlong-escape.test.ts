import assert from "node:assert/strict";
import { test } from "node:test";
import { posix } from "../../src/facade/index.ts";

// Rule 8 of the upload design refuses `%c0`, `%c1` and `%e0%80` to
// `%e0%9f`, the two- and three-byte overlong forms. A decoder that accepts
// those also accepts the longer forms below, which carry the same slash
// and dot.

/** Overlong UTF-8 escapes of `/` or `.` in four, five and six bytes. */
const overlong = [
  "a%f0%80%80%afb",
  "a%F0%80%80%AEb",
  "a%f8%80%80%80%afb",
  "a%fc%80%80%80%80%afb",
  "a\u066af0\u066a80\u066a80\u066aafb",
];

for (const name of overlong) {
  await test(`uploadSegment refuses the overlong escape in ${name}`, () => {
    const result = posix.safeUploadSegment(name);
    const code = result.success ? "accepted" : result.error.code;
    assert.equal(code, "EscapedCharacter");
  });
}
