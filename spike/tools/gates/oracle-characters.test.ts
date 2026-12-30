import assert from "node:assert/strict";
import { test } from "node:test";
import { posix } from "../../src/facade/index.ts";
import {
  charactersFrom,
  charactersIn,
  readRecorded,
  UnicodeSets,
  unicodeSets,
} from "./oracle-lists.fixtures.ts";
import { leavesFolder } from "./oracle-pages.fixtures.ts";

// Perl's Unicode 15.0 lists give this test an independent set of characters
// to check against Hodos. The JavaScript runtime may know characters added in
// later versions of Unicode.

const { sets } = readRecorded(unicodeSets, UnicodeSets);

/** The code of a refusal, or `accepted`. */
const answerTo = (name: string): string => {
  const result = posix.safeUploadSegment(name);
  return result.success ? "accepted" : result.error.code;
};

const directionMarks = charactersIn(sets.Bidi_Control);
const drawnSigns = charactersIn(sets.Prepended_Concatenation_Mark);

/** Every answer to a name that `nameWith` makes of each character. */
const answersTo = (
  characters: ReadonlyArray<string>,
  nameWith: (character: string) => string,
): ReadonlyArray<string> => [
  ...new Set(characters.map(nameWith).map(answerTo)),
];

const between = (character: string) => `a${character}b`;
const first = (character: string) => character + "a";
const last = (character: string) => "a" + character;

await test("each direction mark of Unicode is refused", () => {
  assert.equal(directionMarks.length, 12);
  for (const nameWith of [first, between, last]) {
    assert.deepEqual(answersTo(directionMarks, nameWith), ["DirectionMark"]);
  }
});

await test("prepended concatenation marks are accepted", () => {
  assert.equal(drawnSigns.length, 13);
  for (const nameWith of [first, between, last]) {
    assert.deepEqual(answersTo(drawnSigns, nameWith), ["accepted"]);
  }
});

await test("every other invisible character of Unicode is refused", () => {
  const known = new Set([...directionMarks, ...drawnSigns]);
  const isOther = (character: string) => !known.has(character);
  const invisible = [
    ...charactersIn(sets.Default_Ignorable_Code_Point),
    ...charactersIn(sets.Format),
  ].filter(isOther);
  assert.ok(new Set(invisible).size > 4_100);
  assert.deepEqual(answersTo(invisible, between), ["InvisibleCharacter"]);
});

await test("every noncharacter of Unicode is refused", () => {
  const characters = charactersIn(sets.Noncharacter_Code_Point);
  assert.equal(characters.length, 66);
  assert.deepEqual(answersTo(characters, between), ["PrivateCharacter"]);
});

await test("leading Unicode dashes and edge or repeated spaces fail", () => {
  const spaces = charactersIn(sets.White_Space);
  assert.equal(spaces.length, 25);
  const isAccepted = (name: string) => answerTo(name) === "accepted";
  assert.deepEqual(spaces.map(first).filter(isAccepted), []);
  assert.deepEqual(spaces.map(last).filter(isAccepted), []);
  const three = (character: string) => between(character.repeat(3));
  assert.deepEqual(spaces.map(three).filter(isAccepted), []);
  const dashes = charactersIn(sets.Dash_Punctuation);
  assert.ok(dashes.length > 20);
  assert.deepEqual(answersTo(dashes, first), ["LeadingCharacter"]);
});

const lastPoint = 0x10_ffff;
const everyCharacter = charactersFrom(0, lastPoint);

await test("the length of a name is the length that TextEncoder gives", () => {
  const encoder = new TextEncoder();
  const isWrong = (character: string) => {
    const name = character.repeat(256);
    const result = posix.safeUploadSegment(name);
    const bytes = encoder.encode(name).length;
    return (
      result.success
      || result.error.code !== "NameTooLong"
      || result.error.bytes !== bytes
    );
  };
  // Each character of the first plane, and every 256th of the others.
  const isSampled = (character: string, index: number) =>
    character.length === 1 || index % 256 === 0;
  const sample = everyCharacter.filter(isSampled);
  assert.ok(sample.length > 67_000);
  assert.deepEqual(sample.filter(isWrong), []);
});

const forms = ["NFC", "NFD", "NFKC", "NFKD"];

/** Whether a normal form of the name leads out of its folder. */
const normalizesAway = (name: string): boolean => {
  const normalize = (form: string) => name.normalize(form);
  return forms.map(normalize).some(leavesFolder);
};

await test("no normal form of an upload leads out of its folder", () => {
  const changes = (character: string) =>
    character.normalize("NFKD") !== character;
  const changing = everyCharacter.filter(changes);
  assert.ok(changing.length > 16_000);
  const namesWith = (character: string) => [
    character,
    first(character),
    between(character),
    character + character,
    character + "." + character,
    `..${character}b`,
    `a${character}..${character}b`,
  ];
  const names = changing.flatMap(namesWith);
  const isAccepted = (name: string) => answerTo(name) === "accepted";
  const unsafe = names.filter(normalizesAway);
  assert.ok(unsafe.length > 30, String(unsafe.length));
  assert.deepEqual(unsafe.filter(isAccepted), []);
});
