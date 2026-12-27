import assert from "node:assert/strict";
import { test } from "node:test";
import {
  posix,
  posixPaths,
  segmentsOf,
  textOf,
  url,
  win32,
  win32Paths,
} from "../../src/facade/index.ts";
import { conversions } from "./code-pages.fixtures.ts";
import { callWith } from "./wrong-kinds.ts";

// Sentences of the README that name an example of their own. The list in
// `docs/claims.json` ties each sentence to one of these tests.

const targets = [posix, win32, url, posixPaths, win32Paths];

/** The code of a refusal of an upload name, or `accepted` on every target. */
const uploadAnswer = (name: string): string => {
  const answerOf = ({ safeUploadSegment }: (typeof targets)[number]) => {
    const result = safeUploadSegment(name);
    return result.success ? "accepted" : result.error.code;
  };
  const answers = [...new Set(targets.map(answerOf))];
  assert.equal(answers.length, 1, name);
  return answers.join();
};

await test("uploadSegment refuses .htaccess, which segment takes", () => {
  assert.equal(textOf(posix.segment(".htaccess")), ".htaccess");
  assert.equal(uploadAnswer(".htaccess"), "LeadingCharacter");
});

/** The harmless names that the README lists, with the code of each. */
const harmless: ReadonlyArray<readonly [name: string, code: string]> = [
  [".gitignore", "LeadingCharacter"],
  ["\u0160koda.pdf", "LookAlike"],
  ["Q\uff1a\u8cea\u554f.txt", "LookAlikeName"],
  ["1\uff5e3.pdf", "LookAlikeName"],
  ["\u8acb\u6c42\u00a55000.pdf", "LookAlike"],
  ["50%25%20off.pdf", "EscapedCharacter"],
];

await test("uploadSegment refuses the README's harmless names", () => {
  for (const [name, code] of harmless) {
    assert.equal(uploadAnswer(name), code, name);
  }
});

await test("text in front helps some of the harmless names", () => {
  const passes = (name: string) => uploadAnswer(name) === "accepted";
  assert.ok(passes("file-\u0160koda.pdf"));
  assert.ok(passes("upload-1\uff5e3.pdf"));
  assert.equal(passes("file-1\uff5e3.pdf"), false);
  assert.equal(passes("upload-\u8acb\u6c42\u00a55000.pdf"), false);
  assert.equal(passes("upload-50%25%20off.pdf"), false);
});

await test("uploadSegment refuses the examples in the README's list", () => {
  const examples: ReadonlyArray<readonly [name: string, code: string]> = [
    ["%2drf", "LookAlikeName"],
    ["%7eroot", "LookAlikeName"],
    ["a   b.exe", "WhiteSpace"],
    ["a.txt ", "TrailingDotOrSpace"],
    ["a\u200bb", "InvisibleCharacter"],
    ["a\u2800b", "InvisibleCharacter"],
    ["a\uff0fb", "LookAlikeName"],
    ["a%2fb", "EscapedCharacter"],
    ["GIT~1", "ShortName"],
    ["GIT~1.TXT", "ShortName"],
    ["\u2500 notes.txt", "LookAlikeName"],
    ["\uff5eroot", "LookAlikeName"],
  ];
  for (const [name, code] of examples) {
    assert.equal(uploadAnswer(name), code, name);
  }
  assert.equal(uploadAnswer("Invoice 2026.pdf"), "accepted");
  assert.equal(uploadAnswer("Invoice  2026.pdf"), "accepted");
});

await test("uploadSegment refuses each character for private use", () => {
  const characterAt = (_: unknown, point: number) =>
    String.fromCodePoint(point);
  const isPrivate = (character: string) => /^\p{Co}$/u.test(character);
  const characters = Array.from({ length: 0x11_0000 }, characterAt);
  const privateUse = characters.filter(isPrivate);
  assert.ok(privateUse.length > 130_000);
  const passes = (character: string) =>
    posix.safeUploadSegment(`a${character}b`).success;
  assert.deepEqual(privateUse.filter(passes), []);
});

await test("a star in the emoji style passes until Unicode 17", () => {
  const isOlder = Number(process.versions["unicode"]) < 17;
  const answer = isOlder ? "accepted" : "InvisibleCharacter";
  assert.equal(uploadAnswer("\u2605\ufe0f"), answer);
});

await test("uploadSegment takes names of programs and fractions", () => {
  for (const name of ["page.php", "setup.exe", "1\u00bd cups.txt"]) {
    assert.equal(uploadAnswer(name), "accepted", name);
  }
});

await test("uploadSegment refuses a dot, dash, tilde or space first", () => {
  for (const first of [".", "-", "\u2013", "\u2212", "~", " "]) {
    assert.equal(uploadAnswer(first + "a.txt"), "LeadingCharacter", first);
  }
});

await test("uploadSegment takes the letters of every script", () => {
  const characterAt = (_: unknown, point: number) =>
    String.fromCodePoint(point);
  const isLetter = (character: string) => /^\p{L}$/u.test(character);
  const isRefused = (character: string) =>
    !posix.safeUploadSegment(`ab${character}c`).success;
  const letters = Array.from({ length: 0x11_0000 }, characterAt).filter(
    isLetter,
  );
  assert.ok(letters.length > 130_000);
  // U+02CA looks like an acute accent. The other four draw nothing.
  assert.deepEqual(letters.filter(isRefused), [
    "\u02ca",
    "\u115f",
    "\u1160",
    "\u3164",
    "\uffa0",
  ]);
});

const lenientNames = (pathname: string) => {
  const read = url.safeParseLenient("abs", "noTrailingSlash", pathname);
  return read.success ? segmentsOf(read.data).map(textOf) : read.error;
};

await test("url refuses what URL would resolve or misread", () => {
  const dot = { code: "DotSegment", text: ".." };
  assert.deepEqual(lenientNames("/files/%2e%2e/admin"), {
    code: "InvalidName",
    position: 1,
    reason: dot,
  });
  assert.deepEqual(lenientNames("/a%2Fb"), {
    code: "InvalidName",
    position: 0,
    reason: { code: "ForbiddenCharacter", index: 1 },
  });
  assert.deepEqual(lenientNames("/a//b"), {
    code: "InvalidName",
    position: 1,
    reason: { code: "EmptySegment" },
  });
  assert.deepEqual(lenientNames("//a"), { code: "InvalidRoot" });
});

await test("URL reads a plain ? as the start of the query", () => {
  const address = new URL("/what now?.pdf", "https://example.test/");
  assert.equal(address.pathname, "/what%20now");
  assert.equal(address.search, "?.pdf");
});

await test("url refuses a plain colon first in a relative path", () => {
  const read = (text: string) =>
    url.safeParseLenient("rel", "noTrailingSlash", text);
  const refused = read("12:30");
  assert.ok(!refused.success && refused.error.code === "InvalidEncoding");
  for (const text of ["12%3A30", "./12:30"]) {
    const page = read(text);
    assert.ok(page.success && url.render(page.data) === "12%3A30", text);
  }
  assert.deepEqual(lenientNames("/12:30"), ["12:30"]);
  // The standard reads the text before a plain colon as a scheme.
  const base = "https://example.test/";
  assert.equal(new URL("mailto:30", base).protocol, "mailto:");
  assert.equal(new URL("mailto%3A30", base).protocol, "https:");
});

await test("code in the same program can forge a name", () => {
  const name = posix.segment("a");
  const [hidden] = Object.getOwnPropertySymbols(name);
  assert.ok(hidden !== undefined);
  const secret = "../../secret.txt";
  const property: unknown = Reflect.get(name, hidden);
  assert.ok(typeof property === "object" && property !== null);
  const forged = { [hidden]: { ...property, text: secret } };
  assert.equal(callWith(textOf, forged)(), secret);
});

await test("URL resolves escaped dots and adds a slash", () => {
  const address = new URL("https://example.test/files/%2e%2e/admin");
  assert.equal(address.pathname, "/admin");
  address.pathname = "docs/a";
  assert.equal(address.pathname, "/docs/a");
});

await test("only uploadSegment limits the length of a name", () => {
  const long = "a".repeat(10_000);
  assert.equal(uploadAnswer(long), "NameTooLong");
  for (const { safeSegment } of targets) {
    assert.equal(safeSegment(long).success, true);
  }
});

await test("uploadSegment takes most emoji", () => {
  const characterAt = (_: unknown, point: number) =>
    String.fromCodePoint(point);
  const isEmoji = (character: string) =>
    /^\p{Emoji_Presentation}$/u.test(character);
  const passes = (character: string) =>
    posix.safeUploadSegment(`a${character}.png`).success;
  const emoji = Array.from({ length: 0x11_0000 }, characterAt).filter(isEmoji);
  assert.ok(emoji.length > 1_000);
  assert.ok(emoji.filter(passes).length > emoji.length / 2);
});

await test("other programs read \u00a5 and %25 as path syntax", () => {
  const isBackslash = ({ character, result }: (typeof conversions)[number]) =>
    character === "\u00a5" && result === "\\";
  assert.ok(conversions.some(isBackslash));
  assert.equal(decodeURIComponent("%252f"), "%2f");
  assert.equal(decodeURIComponent("%2f"), "/");
  for (const place of ["%25a", "a%25", "a%25b"]) {
    assert.equal(uploadAnswer(place), "EscapedCharacter", place);
  }
  for (const place of ["\u00a5a", "a\u00a5", "a\u00a5b"]) {
    assert.equal(uploadAnswer(place), "LookAlike", place);
  }
});
