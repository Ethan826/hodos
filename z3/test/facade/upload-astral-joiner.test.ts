import assert from "node:assert/strict";
import { test } from "node:test";
import { posix } from "../../src/facade/index.ts";

// The design allows U+200C between two characters whose Script_Extensions
// name Arabic. U+0628 is such a letter in one UTF-16 unit, and U+1EE00
// (Arabic mathematical alef) is one in two units. On Node 26.6.0 a pattern
// of the form `[class]$` with the `u` flag does not match a final character
// of two units, so the second name is refused there and accepted on
// Node 24.13.0 and Bun 1.5.0.

/** The code of the refusal, or `accepted`. */
const answer = (name: string): string => {
  const result = posix.safeUploadSegment(name);
  return result.success ? "accepted" : result.error.code;
};

await test("a joiner passes between Arabic letters of one unit", () => {
  assert.equal(answer("\u0628\u200c\u0628"), "accepted");
});

await test("a joiner passes between Arabic letters of two units", () => {
  assert.equal(answer("\u{1ee00}\u200c\u{1ee00}"), "accepted");
  assert.equal(answer("\u{1ee00}\u200d\u{1ee00}"), "accepted");
});

await test("a joiner needs such a letter right beside it", () => {
  assert.equal(answer("\u{1ee00}x\u200c\u{1ee00}"), "InvisibleCharacter");
  assert.equal(answer("\u{1ee00}\u200cx\u{1ee00}"), "InvisibleCharacter");
});
