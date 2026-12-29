import assert from "node:assert/strict";
import { test } from "node:test";
import type { Constructors } from "../../src/domain/constructors.ts";
import type { InvalidSegment } from "../../src/domain/invalid-segment.ts";
import { textOf } from "../../src/domain/segment.ts";
import type { Target } from "../../src/domain/target.ts";
import * as posix from "../../src/domain/posix.ts";
import * as url from "../../src/domain/url.ts";

const alphabet = [
  "a",
  ".",
  "/",
  "\\",
  "%",
  "\0",
  "\u0001",
  "\u007f",
  "\u0080",
  "\ud800",
  "\udc00",
];
const emptyWord = "";

/** Independent UTF-16 oracle using numeric ranges and code points. */
const expectedFault = (
  target: Target,
  text: string,
): InvalidSegment<Target> | undefined => {
  if (text === emptyWord) return { _tag: "EmptySegment" };
  if (text === "." || text === "..") return { _tag: "DotSegment", text };
  let index = 0;
  for (const character of text) {
    const point = character.codePointAt(0);
    assert.ok(point !== undefined);
    if (point >= 0xd800 && point <= 0xdfff) {
      return { _tag: "UnpairedSurrogate", index };
    }
    index += character.length;
  }
  index = 0;
  for (const character of text) {
    if (forbidden(target, character)) {
      return { _tag: "ForbiddenCharacter", index };
    }
    index += character.length;
  }
  return undefined;
};

/** POSIX and URL separators and the URL ASCII control range. */
const forbidden = (target: Target, character: string) => {
  const point = character.codePointAt(0);
  assert.ok(point !== undefined);
  if (character === "/" || point === 0) return true;
  return (
    target === "url"
    && (character === "\\" || (point >= 1 && point <= 31) || point === 127)
  );
};

const checkAdmission = <T extends Target>(
  target: T,
  constructors: Constructors<T>,
  text: string,
) => {
  const fault = expectedFault(target, text);
  const actual = constructors.segment(text);
  const message = JSON.stringify(text);
  if (fault !== undefined) {
    assert.deepEqual(actual, { _tag: "Failure", failure: fault }, message);
  } else {
    assert.ok("success" in actual, message);
    assert.equal(textOf(actual.success), text, message);
  }
};

/** Enumerates the empty word and every word through four UTF-16 units. */
const allShortStrings = () => {
  const words = [emptyWord];
  let level = [emptyWord];
  for (let length = 1; length <= 4; length += 1) {
    const extend = (prefix: string) => {
      const appendCharacter = (character: string) => prefix + character;
      return alphabet.map(appendCharacter);
    };
    level = level.flatMap(extend);
    words.push(...level);
  }
  return words;
};

const pointAt = (_unused: unknown, point: number) => point;
const boundaryPoints = [
  ...Array.from({ length: 0xa1 }, pointAt),
  0xd7ff,
  0xd800,
  0xdbff,
  0xdc00,
  0xdfff,
  0xe000,
  0x10ffff,
];

const preserved = [
  "é",
  "e\u0301",
  "\u{1f600}",
  "A",
  "a",
  "%2F",
  "...",
  "CON",
  "a:b",
  "?",
  "#",
  "~",
  " a",
  "a ",
  " ",
];

const admissionSuite = async <T extends Target>(
  target: T,
  constructors: Constructors<T>,
) => {
  await test(`${target} admission of every short string`, () => {
    for (const text of allShortStrings()) {
      checkAdmission(target, constructors, text);
    }
  });
  await test(`${target} admission at code point boundaries`, () => {
    for (const point of boundaryPoints) {
      const character = String.fromCodePoint(point);
      checkAdmission(target, constructors, character);
      checkAdmission(target, constructors, "a" + character + "b");
    }
  });
  await test(`${target} preserves accepted texts exactly`, () => {
    for (const text of preserved) {
      const actual = constructors.segment(text);
      assert.ok("success" in actual, text);
      assert.equal(textOf(actual.success), text);
    }
  });
};

await admissionSuite("posix", posix);
await admissionSuite("url", url);
