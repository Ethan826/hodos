import assert from "node:assert/strict";
import { test } from "node:test";
import type { InvalidUploadSegment } from "../../src/facade/index.ts";
import { posix } from "../../src/facade/index.ts";

// Every format character (category Cf), every space (category Zs) and
// U+2800, first in a name, last in it and between two letters.

type Fault = InvalidUploadSegment | undefined;

const answer = (name: string): Fault => {
  const result = posix.safeUploadSegment(name);
  return result.success ? undefined : result.error;
};

const allCharacters = Array.from({ length: 0x11_0000 }, (_, point) =>
  String.fromCodePoint(point),
);
const matching = (pattern: RegExp) =>
  allCharacters.filter(character => pattern.test(character));

const isMark = (character: string) => /\p{Bidi_Control}/u.test(character);

/** The answers of a name with the character first, inside and last. */
const answers = (character: string) =>
  [character + "b", "a" + character + "b", "a" + character].map(answer);

await test("no format character and no blank braille passes", () => {
  const characters = [...matching(/\p{Cf}/u), "\u2800"];
  assert.ok(characters.length >= 171);
  for (const character of characters) {
    const code = isMark(character) ? "DirectionMark" : "InvisibleCharacter";
    assert.deepEqual(
      answers(character),
      [0, 1, 1].map(index => ({ code, index })),
      character.codePointAt(0)?.toString(16),
    );
  }
});

/** The code points of category Zs, which no Unicode since 6.3 has changed. */
const spaces = Array.from(
  " \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006"
    + "\u2007\u2008\u2009\u200a\u202f\u205f\u3000",
);

await test("one space passes inside a name and at neither end", () => {
  assert.deepEqual(matching(/\p{Zs}/u), spaces);
  for (const space of spaces) {
    const code = space === " " ? "TrailingDotOrSpace" : "WhiteSpace";
    assert.deepEqual(
      answers(space),
      [{ code: "LeadingCharacter" }, undefined, { code, index: 1 }],
      space.codePointAt(0)?.toString(16),
    );
  }
});

await test("any two spaces in a row are refused at the first", () => {
  for (const first of spaces) {
    for (const second of spaces) {
      const run = first + second;
      const fault = { code: "WhiteSpace", index: 2 };
      assert.deepEqual(answer("\u{1f600}" + run + "b"), fault);
      assert.deepEqual(answer("\u{1f600}" + run + " ".repeat(9) + "b"), fault);
      assert.deepEqual(answer(run + "b"), { code: "LeadingCharacter" });
    }
  }
});

await test("nothing else is called invisible inside a name", () => {
  const known = /[\p{Cf}\p{Default_Ignorable_Code_Point}\u2800]/u;
  const isInvisible = (character: string) =>
    answer("a" + character + "b")?.code === "InvisibleCharacter";
  const expected = (character: string) =>
    known.test(character) && !isMark(character);
  assert.deepEqual(
    allCharacters.filter(isInvisible),
    allCharacters.filter(expected),
  );
});
