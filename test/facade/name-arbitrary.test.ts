import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import type { Constructors, Target } from "../../src/facade/index.ts";
import { posix, posixPaths, url, win32 } from "../../src/facade/index.ts";
import { nameOf } from "./name-arbitrary.ts";

/** Fixed, so that every run of this test sees the same names. */
const sample = { seed: 20_261_225, numRuns: 2_000 };
const expectedNames = [
  "data",
  "report.txt",
  "NULL",
  "conx",
  "COM0",
  "COM10",
  "au",
];

const isBuiltName = (name: string): boolean => !expectedNames.includes(name);
// At least three code points exclude a single decomposed `e\u0301` unit.
const hasLetterStart = (name: string): boolean => /^[a-z][^a-z]./isu.test(name);
const hasLaterLetter = (name: string): boolean => /^[^a-z].*[a-z]/iu.test(name);
const hasInnerDotOrSpace = (name: string): boolean =>
  /^[^a-z].*[. ]./iu.test(name);

const checkNames = async <T extends Target>(
  target: string,
  constructors: Constructors<T>,
) => {
  await test(`made names of ${target} are valid and varied`, async () => {
    const made = new Set<string>();
    const collect = (name: string) => {
      assert.ok(constructors.safeSegment(name).success, JSON.stringify(name));
      made.add(name);
    };
    await fc.assert(fc.property(nameOf(constructors), collect), sample);
    for (const name of expectedNames) assert.ok(made.has(name), name);
    const built = [...made].filter(isBuiltName);
    assert.ok(built.some(hasLetterStart), "no built name starts with a letter");
    assert.ok(built.some(hasLaterLetter), "no built name has a later letter");
    assert.ok(built.some(hasInnerDotOrSpace), "no interior dot or space");
  });
};

await checkNames("POSIX", posix);
await checkNames("Windows", win32);
await checkNames("URL", url);
await checkNames("native", posixPaths);
