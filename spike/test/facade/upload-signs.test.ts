import assert from "node:assert/strict";
import { test } from "node:test";
import type { InvalidUploadSegment } from "../../src/facade/index.ts";
import { posix, url, win32 } from "../../src/facade/index.ts";

// A program can convert a checked name to a Windows code page, and another
// can then decode `%2f`, expand `~` or read `-rf` as an option.

const faultOf = (name: string): InvalidUploadSegment | undefined => {
  const result = posix.safeUploadSegment(name);
  return result.success ? undefined : result.error;
};

const refused: ReadonlyArray<string> = [
  // `ƒ` becomes `f`, and `‰` becomes `%`.
  "a%2\u0192b",
  "a%2\u0192..%2\u0192..%2\u0192b",
  "a\u20302fb",
  "a%\u0662fb",
  "a%2\u00e9b",
  "a%\u00e80%afb",
  "a%\uff45\u03000%afb",
  "a%\u00a9\u00bcb",
  "5\u203025.txt",
  "a%\u00b5002fb",
  "a\u066a2\u0192b",
  "a%3\u00e6b",
  "a%0\u0111b",
  // Look-alikes of `~` before a last number, as in `GIT~1`.
  "GIT\uff5e1",
  "GIT\uff5e1.TXT",
  "GIT\u223c1",
  "GIT\u02dc1",
  "GIT\u22481",
  "Nin\u03031.txt",
  "GIT~\uff11",
  "GIT~\u221e",
  "GIT\uff5e1\uff0eTXT",
  "a\u00b7b\uff5e1\u2022TXT",
  "FILE1\uff5e1",
  "\uac00\ub098\ub2e4\ub77c\uff5e1",
  "1\uff5e3.pdf",
  "ch1\uff5e3.pdf",
  "file-1\uff5e3.pdf",
  // One character can become two under NFKC and stays one on a page.
  "\u2122\u2122\u2122\u2122\uff5e3.pdf",
  "\u2122\u2122\u2122e\u0301e\u0301\uff5e1",
  "a\u20302\u3399b",
  // The same at the start, and drawing characters that become `-`.
  "\uff5eroot",
  "\uff5e\u30e1\u30e2\uff5e.txt",
  "\u2248root",
  "\u2500rf",
  "\u2500 notes.txt",
  "\u2588 plan.txt",
  "\u2194rf",
  "\u00acrf",
  // Escapes of `~` and `-` in the same places.
  "%7eroot",
  "%7E.txt",
  "%2drf",
  "%2Drf",
  "GIT%7e1",
  "GIT%7E1.TXT",
  "\u20307eroot",
  "\u066a7eroot",
  "\u066a2drf",
  "\uff057eroot",
  "%2\u0111rf",
  "GIT%7\u00e91",
  "GIT%7e\uff11",
];

const accepted: ReadonlyArray<string> = [
  "1\u6708\uff5e3\u6708.xlsx",
  "2025\uff5e2026.pdf",
  "\u6771\u4eac\uff5e\u5927\u962a.pdf",
  "A\uff5eZ.txt",
  "upload-1\uff5e3.pdf",
  "Ni\u00f11.txt",
  "n\u0303ame.txt",
  "100\u2030.txt",
  "5\u2030 fee.txt",
  "100%\u00e9cologique.pdf",
  "50%\u00e9t\u00e9.txt",
  "100%\u00e7a.txt",
  "a%\u03022fb",
  "a \u2500 b.txt",
  "a\u2194b.txt",
  "\u221e.txt",
  "\u03b1-\u03b2.txt",
  "c\u00f2n.txt",
  "foo%7Ebar.txt",
  "a%2db.txt",
  "quarterly%7e1.txt",
  "%20a.txt",
];

await test("names that a code page turns into a sign are refused", () => {
  const expected = { success: false, error: { code: "LookAlikeName" } };
  for (const name of refused) {
    for (const target of [posix, win32, url]) {
      const answer = target.safeUploadSegment(name);
      assert.deepEqual(answer, expected, JSON.stringify(name));
    }
  }
});

await test("ordinary names with the same signs pass", () => {
  for (const name of accepted) {
    for (const target of [posix, win32, url]) {
      const { success } = target.safeUploadSegment(name);
      assert.equal(success, true, JSON.stringify(name));
    }
  }
});

await test("normalization can expose a Windows hyphen at the start", () => {
  const expected = { code: "LookAlikeName" };
  assert.deepEqual(faultOf("\u207brf"), expected);
  assert.deepEqual(faultOf("\u208b notes.txt"), expected);
});

await test("a code page can supply the dot in a short name", () => {
  const expected = { code: "LookAlikeName" };
  assert.deepEqual(faultOf("GIT\uff5e1\u2022TXT"), expected);
  assert.deepEqual(faultOf("GIT\uff5e1\u2026TXT"), expected);
});

await test("canonical composition can expose a code-page hex digit", () => {
  const expected = { code: "LookAlikeName" };
  assert.deepEqual(faultOf("a%e\u03000%afb"), expected);
});

await test("canonical decomposition can expose a code-page hex digit", () => {
  const expected = { code: "LookAlikeName" };
  assert.deepEqual(faultOf("a%0\u03acb"), expected);
});

await test("a name that 1.1.0 refused keeps its fault", () => {
  const rows: ReadonlyArray<readonly [string, InvalidUploadSegment]> = [
    ["\uff5ea   b", { code: "WhiteSpace", index: 2 }],
    ["a%2f\uff5e1", { code: "EscapedCharacter", index: 1 }],
    ["\u0160a\uff5e1", { code: "LookAlike", index: 0 }],
    ["~\uff5e1", { code: "LeadingCharacter" }],
  ];
  for (const [name, fault] of rows) assert.deepEqual(faultOf(name), fault);
});
