import assert from "node:assert/strict";
import { test } from "node:test";
import type { InvalidUploadSegment } from "../../src/facade/index.ts";
import { posix, url, win32 } from "../../src/facade/index.ts";
import type { Conversion } from "./code-pages.fixtures.ts";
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
  ["\uff33\u030ckoda.pdf", lookAlikeAt(0)],
  ["\u0160\u0323a.pdf", lookAlikeAt(0)],
  ["a\u0341..\u0341b.pdf", lookAlikeName],
  ["aS\u030c..S\u030cb.pdf", lookAlikeName],
  ["\u2022", lookAlikeName],
  ["\u2022\u2022", lookAlikeName],
  ["\u00b7 \u00b7", lookAlikeName],
  ["\u2022htaccess", lookAlikeName],
  ["\u00b7env", lookAlikeName],
  ["\u0387env", lookAlikeName],
  ["\u066c7z", lookAlikeName],
  ["\u2026htaccess", lookAlikeName],
  ["\u2022_x", lookAlikeName],
  ["\u2022\uff48taccess", lookAlikeName],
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
  "a\u0160. \u0160b",
  "\u3105\uff1a.txt",
  "caf\u00e9.txt",
  "cafe\u0301.txt",
  "Vie\u0302\u0301t.pdf",
  "Jose\u0301...e\u0301.txt",
  "rock'n'roll.mp3",
  "\u2022 list.txt",
  "\u2022\u2022\u2022.txt",
  "\u2026 and more.txt",
  "a\u2022b.txt",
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
    ["\u2022a   b", { code: "WhiteSpace", index: 2 }],
    ["S\u030ckoda   b", { code: "WhiteSpace", index: 6 }],
    ["a\u0160..\u0160b   c", { code: "WhiteSpace", index: 6 }],
  ];
  for (const [name, fault] of rows) assert.deepEqual(faultOf(name), fault);
});

/** The characters that a page changes, with the text that they become. */
const pageOf = (page: number): ReadonlyMap<string, string> => {
  const isOnPage = ({ pages }: Conversion) => pages.includes(page);
  const replacement = ({
    character,
    result,
  }: Conversion): readonly [string, string] => [character, result];
  return new Map(conversions.filter(isOnPage).map(replacement));
};

const pagesOf = ({ pages }: Conversion) => pages;
const pages = [...new Set(conversions.flatMap(pagesOf))];
const emptyText = "";

/** Every text of up to three pieces from the list, including empty text. */
const shortTexts = (pieces: ReadonlyArray<string>): ReadonlyArray<string> => {
  const extend = (prefix: string) => {
    const append = (piece: string) => prefix + piece;
    return pieces.map(append);
  };
  const pairs = pieces.flatMap(extend);
  const triples = pairs.flatMap(extend);
  return [emptyText, ...pieces, ...pairs, ...triples];
};

/** Whether a converted name leaves its folder or is only dots. */
const leadsAway = (path: string): boolean =>
  /(?:^|[/\\])\.[ .]*\.[ .]*(?:[/\\]|$)|^[ .]+$|^[a-z]:|^[/\\]/iu.test(path);

/** A program can also normalize a name before it converts it. */
const spellings = (name: string): ReadonlyArray<string> => {
  const normalize = (form: string) => name.normalize(form);
  return [name, ...["NFC", "NFD", "NFKC", "NFKD"].map(normalize)];
};

/** Pieces that become `\u0160`, dots or a colon under normalization. */
const pieces = ["a", ".", " ", "\uff33", "\u030c", "\u2025", "\ufe13"];

const converter = (changes: ReadonlyMap<string, string>) => {
  const change = (character: string) => changes.get(character) ?? character;
  return (name: string) => Array.from(name, change).join(emptyText);
};

const isAccepted = (name: string) => faultOf(name) === undefined;

await test("no short name leads out of its folder", () => {
  assert.equal(conversions.length, 25);
  for (const page of pages) {
    const changes = pageOf(page);
    const convert = converter(changes);
    const leadsAwayAfterConversion = (spelling: string) =>
      leadsAway(convert(spelling));
    const isUnsafe = (name: string) =>
      spellings(name).some(leadsAwayAfterConversion);
    const names = shortTexts([...pieces, ...changes.keys()]);
    const unsafe = names.filter(isUnsafe);
    assert.ok(unsafe.length > 0);
    const passed = unsafe.filter(isAccepted);
    assert.deepEqual(passed, [], "code page " + String(page));
  }
});

await test("a leading character that composes with a caron to Š fails", () => {
  const characterAt = (_: unknown, point: number) =>
    String.fromCodePoint(point);
  const startsWithS = (character: string) =>
    character.normalize("NFKD").startsWith("S");
  const leads = Array.from({ length: 0x11_0000 }, characterAt).filter(
    startsWithS,
  );
  assert.ok(leads.includes("\uff33"));
  for (const lead of leads) {
    const name = lead + "\u030ckoda.pdf";
    const isRoot = name.normalize("NFKC").startsWith("\u0160");
    if (isRoot) assert.notEqual(faultOf(name), undefined, name);
  }
});

await test("no first character makes the name .htaccess", () => {
  const htaccess = ".htaccess";
  const becomesHtaccess = (name: string) =>
    pages.some(page => {
      const convert = converter(pageOf(page));
      const isHtaccess = (spelling: string) => convert(spelling) === htaccess;
      return spellings(name).some(isHtaccess);
    });
  const dotLike = conversions
    .filter(({ result }) => result === ".")
    .map(({ character }) => character);
  const names = [...dotLike, "\u0387"].map(first => first + "htaccess");
  assert.equal(names.length, 8);
  assert.ok(names.every(becomesHtaccess));
  assert.deepEqual(names.filter(isAccepted), []);
});
