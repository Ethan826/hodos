import assert from "node:assert/strict";
import { test } from "node:test";
import type { InvalidUploadSegment } from "../../src/facade/index.ts";
import { posix } from "../../src/facade/index.ts";

// Version 1.0.1 had no rule for U+2800, and its only rule for white space was
// for the ASCII space at the start or the end. A name that it refused keeps
// its code and its index, so the new faults come last.

type Row = readonly [text: string, fault: InvalidUploadSegment];

const checkRows = (rows: ReadonlyArray<Row>) => {
  for (const [text, error] of rows) {
    const label = JSON.stringify(text);
    const answer = posix.safeUploadSegment(text);
    assert.deepEqual(answer, { success: false, error }, label);
  }
};

const blank = "\u2800";
const spaces = "\u00a0\u00a0";
const wide = "\u6f22".repeat(85);

/** A name that breaks an older rule after its first unit. */
const olderFaults = (start: string): ReadonlyArray<Row> => [
  [start + wide, { code: "NameTooLong", bytes: 255 + byteLength(start) }],
  [start + "?", { code: "ForbiddenCharacter", index: start.length }],
  [start + "b.", { code: "TrailingDotOrSpace", index: start.length + 1 }],
  [start + "\u009b", { code: "ForbiddenCharacter", index: start.length }],
  [start + "\u200f", { code: "DirectionMark", index: start.length }],
  [start + "\u200b", { code: "InvisibleCharacter", index: start.length }],
  [start + "\uf03a", { code: "PrivateCharacter", index: start.length }],
  [start + "\u2044", { code: "LookAlike", index: start.length }],
  [start + "%2f", { code: "EscapedCharacter", index: start.length }],
  [start + "\uff0f", { code: "LookAlikeName" }],
  [start + "~1", { code: "ShortName" }],
];

const byteLength = (text: string) => new TextEncoder().encode(text).length;

await test("the older faults come before the new ones", () => {
  checkRows(olderFaults(blank));
  checkRows(olderFaults(spaces));
  checkRows(olderFaults("a" + spaces));
  checkRows([
    ["-a" + blank, { code: "LeadingCharacter" }],
    [" a" + blank, { code: "LeadingCharacter" }],
  ]);
});

await test("an invisible character comes before white space", () => {
  checkRows([
    ["\u00a0a   b" + blank, { code: "InvisibleCharacter", index: 6 }],
    ["a   b\ufff9", { code: "InvisibleCharacter", index: 5 }],
  ]);
});

await test("white space at the start comes before a run", () => {
  checkRows([
    ["\u3000a   b", { code: "LeadingCharacter" }],
    ["a \u00a0 b\u3000", { code: "WhiteSpace", index: 1 }],
    ["a \u00a0b\u3000", { code: "WhiteSpace", index: 4 }],
    ["a b\u3000\u3000", { code: "WhiteSpace", index: 3 }],
  ]);
});

await test("a permitted joiner does not hide a later format character", () => {
  checkRows([
    ["\u0628\u200c\u0628\ufff9", { code: "InvisibleCharacter", index: 3 }],
    [
      "\u0628\u200c\u0628\u06dd\u2800",
      { code: "InvisibleCharacter", index: 4 },
    ],
  ]);
});
