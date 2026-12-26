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

/** The 13 format characters that a font draws, such as U+06DD. */
const visibleSigns = Array.from(
  "\u0600\u0601\u0602\u0603\u0604\u0605\u06dd\u070f\u0890\u0891\u08e2"
    + "\u{110bd}\u{110cd}",
);

const isMark = (character: string) => /\p{Bidi_Control}/u.test(character);

/** The answers of a name with the character first, inside and last. */
const answers = (character: string) =>
  [character + "b", "a" + character + "b", "a" + character].map(answer);

await test("the 13 visible format characters pass in any place", () => {
  assert.equal(visibleSigns.length, 13);
  for (const sign of visibleSigns) {
    assert.match(sign, /^\p{Cf}$/u);
    assert.deepEqual(answers(sign), [undefined, undefined, undefined]);
  }
});

await test("no other format character and no blank braille passes", () => {
  const isOther = (character: string) => !visibleSigns.includes(character);
  const characters = [...matching(/\p{Cf}/u).filter(isOther), "\u2800"];
  assert.ok(characters.length >= 158);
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

await test("three spaces are refused at the first, and two pass", () => {
  for (const first of spaces) {
    for (const second of spaces) {
      const run = first + second;
      const fault = { code: "WhiteSpace", index: 2 };
      assert.equal(answer("\u{1f600}" + run + "b"), undefined);
      for (const third of spaces) {
        assert.deepEqual(answer("\u{1f600}" + run + third + "b"), fault);
      }
      const atEnd = second === " " ? "TrailingDotOrSpace" : "WhiteSpace";
      assert.equal(answer("\u{1f600}" + run)?.code, atEnd);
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
    known.test(character)
    && !isMark(character)
    && !visibleSigns.includes(character);
  assert.deepEqual(
    allCharacters.filter(isInvisible),
    allCharacters.filter(expected),
  );
});
