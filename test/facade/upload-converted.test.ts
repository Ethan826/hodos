import assert from "node:assert/strict";
import { test } from "node:test";
import type { InvalidUploadSegment } from "../../src/facade/index.ts";
import { posix, url, win32 } from "../../src/facade/index.ts";
import { conversions } from "./code-pages.fixtures.ts";

// A program can check a name and then convert it to a Windows code page. These
// tests read the converted name as Windows does.

const lookAlikeName: InvalidUploadSegment = { code: "LookAlikeName" };
const lookAlikeAt = (index: number): InvalidUploadSegment => ({
  code: "LookAlike",
  index,
});

const faultOf = (name: string): InvalidUploadSegment | undefined => {
  const result = posix.safeUploadSegment(name);
  return result.success ? undefined : result.error;
};

const refused: ReadonlyArray<readonly [string, InvalidUploadSegment]> = [
  ["a\u00b4..\u00b4..\u00b4b.pdf", lookAlikeAt(1)],
  ["\u00b4", lookAlikeAt(0)],
  ["rock\u00b4n\u00b4roll.mp3", lookAlikeAt(4)],
  ["\u3107\u311a\u02ca.txt", lookAlikeAt(2)],
  ["\u0301a.txt", lookAlikeAt(0)],
  ["\u0341a.txt", lookAlikeAt(0)],
  ["a\u1ffdb.txt", lookAlikeAt(1)],
  ["\u0160koda.pdf", lookAlikeAt(0)],
  ["S\u030ckoda.pdf", lookAlikeAt(0)],
  ["\u0160\u0323a.pdf", lookAlikeAt(0)],
  ["a\u0341..\u0341b.pdf", lookAlikeName],
  ["aS\u030c..S\u030cb.pdf", lookAlikeName],
  ["\u2022", lookAlikeName],
  ["\u2022\u2022", lookAlikeName],
  ["\u00b7 \u00b7", lookAlikeName],
  ["a\u0160..\u0160..\u0160b.pdf", lookAlikeName],
  ["a\u0301..\u0301b.pdf", lookAlikeName],
  ["a\u0160.\u2026", lookAlikeName],
  ["\u2026.\u0160a", lookAlikeName],
  ["a\u0160\u2022 \u2022\u0301b", lookAlikeName],
  ["a\u0160\u2024\u2024\u0160b", lookAlikeName],
  ["a\u0160\ufe52\ufe52\u0160b", lookAlikeName],
  ["a\u0160\u2025\u0160b", lookAlikeName],
  ["a\u0301\ufe30\u0301b", lookAlikeName],
  ["\u00b7\u2025", lookAlikeName],
  ["C\ufe13evil.txt", lookAlikeName],
  ["C\u2a74evil.txt", lookAlikeName],
  ["C\uff1aevil.txt", lookAlikeName],
  ["\uff23\uff1aevil.txt", lookAlikeName],
  ["C\u0327\uff1aevil.txt", lookAlikeName],
  ["\u00c9\u2236evil.txt", lookAlikeName],
  ["C\u0589evil.txt", lookAlikeName],
  ["C\ufe55evil.txt", lookAlikeName],
  ["C\u2026evil.txt", lookAlikeName],
  ["\u{1d402}\uff1aevil.txt", lookAlikeName],
  ["Q\uff1a\u8cea\u554f.txt", lookAlikeName],
];

const accepted: ReadonlyArray<string> = [
  "file-\u0160koda.pdf",
  "file-S\u030ckoda.pdf",
  "Du\u0161an \u0160imek.pdf",
  "\u0161unka.pdf",
  "hm...\u0160tefan.txt",
  "a\u0160.\u0160b",
  "caf\u00e9.txt",
  "cafe\u0301.txt",
  "Vie\u0302\u0301t.pdf",
  "Jose\u0301...e\u0301.txt",
  "rock'n'roll.mp3",
  "\u2022 list.txt",
  "\u2022\u2022\u2022.txt",
  "a\u00b7b.txt",
  "wait\u2026",
  "wait\u2026.txt",
  "1\uff1a\u306f\u3058\u3081\u306b.txt",
  "\u4f8b\uff1a\u898b\u7a4d\u66f8.pdf",
  "\uac00\uff1a\ubaa9\ub85d.txt",
  "\u30a2\uff1a.txt",
  "\u3042\uff1a.txt",
  "\u8b70\u4e8b\u9332\uff1a\u6700\u7d42.docx",
  "Re\uff1ameeting.pdf",
];

await test("names that a code page makes unsafe are refused", () => {
  for (const [name, fault] of refused) {
    for (const target of [posix, win32, url]) {
      const answer = target.safeUploadSegment(name);
      const expected = { success: false, error: fault };
      assert.deepEqual(answer, expected, JSON.stringify(name));
    }
  }
});

await test("ordinary names with the same characters pass", () => {
  for (const name of accepted) {
    assert.equal(faultOf(name), undefined, JSON.stringify(name));
  }
});

await test("a name that 1.0.1 refused keeps its fault", () => {
  const rows: ReadonlyArray<readonly [string, InvalidUploadSegment]> = [
    ["-\u00b4a", { code: "LeadingCharacter" }],
    ["PROGR\u00b4~1", { code: "ShortName" }],
    ["a\u00b4%2f", { code: "EscapedCharacter", index: 2 }],
    ["C\uff1aa   b", { code: "WhiteSpace", index: 3 }],
  ];
  for (const [name, fault] of rows) assert.deepEqual(faultOf(name), fault);
});

/** The characters that a page changes, with the text that they become. */
const pageOf = (page: number): ReadonlyMap<string, string> =>
  new Map(
    conversions
      .filter(({ pages }) => pages.includes(page))
      .map(({ character, result }) => [character, result]),
  );

const pages = [...new Set(conversions.flatMap(row => row.pages))];

/** Every text of one to `length` characters from the list. */
const textsOf = (
  characters: ReadonlyArray<string>,
  length: number,
): ReadonlyArray<string> => {
  const longer = (texts: ReadonlyArray<string>) =>
    texts.flatMap(text => characters.map(character => text + character));
  const lengths = Array.from({ length }, (_, index) => index);
  return lengths.reduce<ReadonlyArray<string>>(
    texts => ["", ...longer(texts)],
    [""],
  );
};

/** Whether a converted name leaves its folder or is only dots. */
const leadsAway = (path: string): boolean =>
  /(?:^|[/\\])\.[ .]*\.[ .]*(?:[/\\]|$)|^[ .]+$|^[a-z]:|^[/\\]/iu.test(path);

await test("no short name leads out of its folder", () => {
  assert.equal(conversions.length, 25);
  for (const page of pages) {
    const changes = pageOf(page);
    const convert = (name: string) =>
      Array.from(name, character => changes.get(character) ?? character).join(
        "",
      );
    const names = textsOf(["a", ".", " ", ...changes.keys()], 4);
    const unsafe = names.filter(name => leadsAway(convert(name)));
    assert.ok(unsafe.length > 0);
    const passed = unsafe.filter(name => faultOf(name) === undefined);
    assert.deepEqual(passed, [], "code page " + String(page));
  }
});
