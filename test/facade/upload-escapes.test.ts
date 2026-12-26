import assert from "node:assert/strict";
import { test } from "node:test";
import { posix, url, win32 } from "../../src/facade/index.ts";

// A careless decoder takes the length of a sequence from its first byte and
// joins the low six bits of the bytes after it. It never asks whether the
// character needed so many bytes, so `%f0%80%80%af` gives it a slash. No
// accepted name may contain a character written in more bytes than it needs.

/** The bytes from the first to the last, both included. */
const bytesFrom = (first: number, last: number): ReadonlyArray<number> =>
  Array.from({ length: last - first + 1 }, (_, step) => first + step);

/** How a decoder reads the sequences that some first bytes start. */
interface Form {
  readonly leads: ReadonlyArray<number>;
  readonly length: number;
  /** The low bits of the first byte that belong to the character. */
  readonly mask: number;
  /** The least character that needs so many bytes. */
  readonly least: number;
}

const forms: ReadonlyArray<Form> = [
  { leads: bytesFrom(0xc0, 0xdf), length: 2, mask: 0x1f, least: 0x80 },
  { leads: bytesFrom(0xe0, 0xef), length: 3, mask: 0x0f, least: 0x800 },
  { leads: bytesFrom(0xf0, 0xf7), length: 4, mask: 0x07, least: 2 ** 16 },
  { leads: bytesFrom(0xf8, 0xfb), length: 5, mask: 0x03, least: 2 ** 21 },
  { leads: [0xfc, 0xfd], length: 6, mask: 0x01, least: 2 ** 26 },
  // Not a form of UTF-8. Some decoders read these with 7, 8 or 13 bytes.
  { leads: [0xfe, 0xff], length: 7, mask: 0, least: 2 ** 31 },
  { leads: [0xfe, 0xff], length: 8, mask: 0, least: 2 ** 31 },
  { leads: [0xff], length: 13, mask: 0, least: 2 ** 31 },
];

const followers = bytesFrom(0x80, 0xbf);

/**
 * The bytes after the first: every second byte, then `%80` as often as the
 * length needs, then endings that spell every ASCII character.
 */
const restsOf = (length: number): ReadonlyArray<ReadonlyArray<number>> => {
  if (length === 2) return followers.map(last => [last]);
  const endings = length === 3 ? [[]] : [[0x80], [0x81]];
  const filled = Array.from({ length: Math.max(0, length - 4) }, () => 0x80);
  return followers.flatMap(second =>
    endings.flatMap(ending =>
      followers.map(last => [second, ...filled, ...ending, last]),
    ),
  );
};

const escapeOf = (byte: number): string => "%" + byte.toString(16);

/** A name with the sequence in it, if the character is written too long. */
const overlongNames = ({ leads, length, mask, least }: Form) => {
  const addByte = (sum: number, byte: number) => sum * 64 + (byte & 0x3f);
  const rests = restsOf(length);
  return leads.flatMap(lead =>
    rests
      .filter(rest => rest.reduce(addByte, lead & mask) < least)
      .map(rest => "a" + [lead, ...rest].map(escapeOf).join("") + "b"),
  );
};

await test("no accepted name has a character in needless bytes", () => {
  const names = forms.flatMap(overlongNames);
  assert.equal(names.length, 6656);
  const inCapitals = names.map(name => name.toUpperCase());
  const inArabic = [...names, ...inCapitals].map(name =>
    name.replaceAll("%", "\u066a"),
  );
  for (const { safeUploadSegment } of [posix, win32, url]) {
    const isMissed = (name: string) => {
      const result = safeUploadSegment(name);
      return result.success || result.error.code !== "EscapedCharacter";
    };
    assert.deepEqual(names.concat(inCapitals, inArabic).filter(isMissed), []);
  }
});

await test("an escape that is broken in another way still passes", () => {
  for (const name of ["a%e1%af", "a%80", "a%c2", "a%f5%80%80%af", "a%f8%88"]) {
    assert.equal(posix.safeUploadSegment(name).success, true, name);
  }
});

await test("a character that needs its bytes is accepted as escapes", () => {
  const isAccepted = (code: number) => {
    const escaped = encodeURIComponent(String.fromCodePoint(code));
    return posix.safeUploadSegment("a" + escaped).success;
  };
  // The first and the last character of each length, around the surrogates.
  const twoOrThree = [0x80, 0x7ff, 0x800, 0xd7ff, 0xe000, 0xffff];
  const codes = [...twoOrThree, 0x1_0000, 0x10_ffff];
  assert.deepEqual(codes.filter(isAccepted), codes);
});

await test("a percentage before a word is an ordinary name", () => {
  const names = ["50%fat-milk.jpg", "100%fabric.png", "20%fee.pdf"];
  for (const name of [...names, "50%female.csv", "80%ffmpeg.log"]) {
    assert.equal(posix.safeUploadSegment(name).success, true, name);
  }
});
