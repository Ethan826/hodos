import assert from "node:assert/strict";
import * as fc from "fast-check";
import { win32 } from "../../src/facade/index.ts";
import { attacks } from "../../test/facade/attacks.ts";
import { refusalRows } from "./windows-refusals.fixtures.ts";

/** A name and its independently declared lexical admission. */
export interface Name {
  readonly text: string;
  readonly accepted: boolean;
}

/** The four independent filesystem calls for each name. */
export type Operation =
  "dotnet-file" | "node-file" | "dotnet-directory" | "node-directory";

/** A request has a unique directory and identifier. */
export interface Request extends Name {
  readonly id: string;
  readonly operation: Operation;
}

const operations: ReadonlyArray<Operation> = [
  "dotnet-file",
  "node-file",
  "dotnet-directory",
  "node-directory",
];

const accepted = (text: string): Name => ({ text, accepted: true });
const refused = (text: string): Name => ({ text, accepted: false });
const controls = (start: number, count: number) => {
  const betweenLetters = (_: unknown, index: number) =>
    "a" + String.fromCharCode(start + index) + "b";
  return Array.from({ length: count }, betweenLetters);
};
/**
 * Three names that Hodos accepts and that other checks reserve. CPython's
 * `ntpath.isreserved` upper-cases the dotless i, so it reads the last name
 * as `CONIN$`. `COM0`, below, was in the trial of 2026-12-23.
 */
export const doubtfulNames = ["LPT0", "CLOCK$", "con\u0131n$"];
const additionalAccepted = [
  ".temp",
  " lead",
  ...doubtfulNames,
  "COM0",
  "COM10",
  "NULL",
  "\u{1f600}",
  "x".repeat(200),
  ...controls(0x80, 5),
  ...controls(0x86, 26),
];
const additionalRefused = [
  "a\0b",
  "a<b",
  "a|b",
  "a*b",
  "a/b",
  "a\\b",
  "NUL.txt",
  "LPT\u00b2",
  "CONOUT$",
  "a:b",
  "a.",
  "a ",
  ...controls(1, 7),
  ...controls(9, 1),
  ...controls(11, 21),
];
const namesIn = (group: (typeof attacks.names)[number]) => group.attacks;
const tableNames = attacks.names.flatMap(namesIn);
const fromAttack = (attack: (typeof tableNames)[number]): Name => ({
  text: attack.text,
  accepted: "accepted" in attack.win32,
});

/** Fixed names include every A01 name and the additional trial cases. */
export const fixedNames: ReadonlyArray<Name> = [
  ...tableNames.map(fromAttack),
  ...additionalAccepted.map(accepted),
  ...additionalRefused.map(refused),
];

/** Windows before the 2021 correction could mark a disk as damaged. */
export const excludedNames: ReadonlyArray<string> = [":$i30:$bitmap"];

const pieces = [
  "a",
  "Z",
  "9",
  ".",
  " ",
  "%",
  "\u0301",
  "\u00e9",
  "\u{1f642}",
  "\u0939",
  "\u007f",
  "\uff0f",
  "~",
  "$",
];
const samples = await fc.sample(
  fc.array(fc.constantFrom(...pieces), {
    minLength: 1,
    maxLength: 45,
  }),
  { seed: 20261223, numRuns: 300 },
);
const generatedName = (parts: ReadonlyArray<string>, index: number) =>
  accepted("g" + String(index) + parts.join("") + "z");

/** Seeded names have safe first and last characters and at most 100 units. */
export const generatedNames = samples.map(generatedName);

/** The one name whose length exceeds both the name and path limits. */
export const longName = "a".repeat(300);

const requestsFor = (name: Name, index: number): ReadonlyArray<Request> => {
  const request = (operation: Operation, offset: number): Request => ({
    ...name,
    operation,
    id: String(index * operations.length + offset),
  });
  return operations.map(request);
};
const included = (name: Name) => !excludedNames.includes(name.text);

/** Every name except the explicit safety exclusion gets four cases. */
export const cases = [...fixedNames, ...generatedNames]
  .filter(included)
  .flatMap(requestsFor);

/** Checks admission against the table, never derives it from the library. */
export const verifyNames = () => {
  const names = [...fixedNames, ...generatedNames];
  const textOf = (name: Name) => name.text;
  assert.equal(new Set(names.map(textOf)).size, names.length);
  for (const name of names) {
    const label = JSON.stringify(name.text);
    assert.equal(win32.safeSegment(name.text).success, name.accepted, label);
    if (!name.accepted) {
      const matches = (row: (typeof refusalRows)[number]) =>
        row.name === name.text;
      assert.equal(refusalRows.filter(matches).length, 1, label);
    }
  }
  for (const name of generatedNames) {
    assert.ok(name.text.length <= 100, JSON.stringify(name.text));
  }
};

/** Missing, extra and repeated identifiers all fail the comparison. */
export const verifyAnswers = (
  requests: ReadonlyArray<{ readonly id: string }>,
  answers: ReadonlyArray<{ readonly id: string }>,
) => {
  const idOf = (item: { readonly id: string }) => item.id;
  const identifiers = (items: ReadonlyArray<{ readonly id: string }>) =>
    items.map(idOf).sort();
  assert.deepEqual(identifiers(answers), identifiers(requests));
  assert.equal(new Set(identifiers(requests)).size, requests.length);
};
