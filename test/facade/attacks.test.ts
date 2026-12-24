import assert from "node:assert/strict";
import { test } from "node:test";
import type { Case } from "./attack-cases.ts";
import { cases } from "./attack-cases.ts";
import { families } from "./attack-families.ts";
import { exported, roles } from "./attack-readers.ts";
import { attacks } from "./attacks.ts";

const everyCase = Object.values(cases).flat();

await test("upload name rules refuse 96 of the 119 name attacks", () => {
  const rows = attacks.names.flatMap(({ attacks: names }) => names);
  assert.equal(rows.length, 119);
  const refused = rows.filter(({ upload }) => "refused" in upload);
  assert.equal(refused.length, 96);
});

/** Compares each answer, naming the function and the text of the attack. */
const checkAll = (chosen: ReadonlyArray<Case>) => {
  for (const { row, reader, actual, expected } of chosen) {
    assert.deepEqual(
      actual,
      expected,
      `${reader}, ${row}: got `
        + `${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`,
    );
  }
};

for (const family of Object.keys(families)) {
  for (const verdict of ["refuses", "accepts"] as const) {
    const belongs = (item: Case) =>
      item.family === family && item.verdict === verdict;
    const chosen = everyCase.filter(belongs);
    if (chosen.length > 0) {
      await test(`${verdict}: ${family}`, () => {
        checkAll(chosen);
      });
    }
  }
}

await test("every family has an attack", () => {
  const familyOf = ({ family }: Case) => family;
  const used = new Set<string>(everyCase.map(familyOf));
  const unused = (family: string) => !used.has(family);
  assert.deepEqual(Object.keys(families).filter(unused), []);
});

await test("no attack is in the table twice", () => {
  const keyOf = ({ row, reader }: Case) => `${reader} ${row}`;
  assert.equal(new Set(everyCase.map(keyOf)).size, everyCase.length);
});

/** The functions of one target that read a kind of text, by their role. */
const readersOf = (
  target: "posix" | "win32" | "url",
  ...kinds: ReadonlyArray<string>
) => {
  const reads = ([, role]: readonly [string, string]) => kinds.includes(role);
  const fullName = ([name]: readonly [string, string]) => `${target}.${name}`;
  return Object.entries(roles[target]).filter(reads).map(fullName);
};

const required = {
  names: [
    ...readersOf("posix", "name"),
    ...readersOf("win32", "name"),
    ...readersOf("url", "name"),
  ],
  posix: readersOf("posix", "path"),
  win32: readersOf("win32", "path"),
  url: readersOf("url", "path"),
  shares: readersOf("win32", "share", "path"),
};

await test("every public function has a stated kind of text", () => {
  for (const place of ["posix", "win32", "url", "top"] as const) {
    assert.deepEqual(
      [...exported[place]].sort(),
      Object.keys(roles[place]).sort(),
      place,
    );
  }
});

const countRows = (
  count: number,
  group: {
    readonly attacks: ReadonlyArray<unknown>;
  },
) => count + group.attacks.length;

const noRows = 0;

await test("every function that reads text meets every attack of its kind", () => {
  for (const kind of ["names", "posix", "win32", "url", "shares"] as const) {
    const attackCount = attacks[kind].reduce(countRows, noRows);
    assert.ok(attackCount > 0, kind);
    for (const reader of required[kind]) {
      const ranIt = (item: Case) => item.reader === reader;
      assert.equal(
        cases[kind].filter(ranIt).length,
        attackCount,
        `${reader} on ${kind}`,
      );
    }
  }
});
