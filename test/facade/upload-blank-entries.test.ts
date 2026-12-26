import assert from "node:assert/strict";
import { test } from "node:test";
import * as forEffect from "../../src/facade/effect/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/index.ts";
import * as main from "../../src/facade/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/index.ts";

// Each entry writes the failures of `uploadSegment` in its own form. The
// adapters for Effect and fp-ts name a failure with `_tag`, and the others
// with `code`.

/** A name and its fault: a code, and an index where the fault has one. */
const refused: ReadonlyArray<readonly [string, string, object]> = [
  ["a\u2800b", "InvisibleCharacter", { index: 1 }],
  ["\u00a0a", "LeadingCharacter", {}],
  ["a\u3000", "WhiteSpace", { index: 1 }],
  ["a   b", "WhiteSpace", { index: 1 }],
];

await test("the main entry refuses blanks on every target and service", () => {
  const { posix, win32, url, posixPaths, win32Paths } = main;
  for (const library of [posix, win32, url, posixPaths, win32Paths]) {
    for (const [text, code, rest] of refused) {
      const error = { code, ...rest };
      const answer = library.safeUploadSegment(text);
      assert.deepEqual(answer, { success: false, error }, text);
    }
  }
});

await test("the neverthrow entry refuses blanks with a code", () => {
  const { posix, win32, url, posixPaths, win32Paths } = forNeverthrow;
  for (const library of [posix, win32, url, posixPaths, win32Paths]) {
    for (const [text, code, rest] of refused) {
      const answer = library.uploadSegment(text);
      assert.ok(answer.isErr(), text);
      assert.deepEqual(answer.error, { code, ...rest }, text);
    }
  }
});

await test("the Effect entry refuses blanks with a tag", () => {
  const { posix, win32, url, posixPaths, win32Paths } = forEffect;
  for (const library of [posix, win32, url, posixPaths, win32Paths]) {
    for (const [text, tag, rest] of refused) {
      const answer = library.uploadSegment(text);
      assert.ok("failure" in answer, text);
      assert.deepEqual(answer.failure, { _tag: tag, ...rest }, text);
    }
  }
});

await test("the fp-ts entry refuses blanks with a tag", () => {
  const { posix, win32, url } = forFpTs;
  for (const library of [posix, win32, url]) {
    for (const [text, tag, rest] of refused) {
      const answer = library.uploadSegment(text);
      assert.ok("left" in answer, text);
      assert.deepEqual(answer.left, { _tag: tag, ...rest }, text);
    }
  }
});
