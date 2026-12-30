import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import { append, posix } from "../../src/facade/index.ts";
import type { SafeResult } from "../../src/facade/zipper/index.ts";
import {
  extract,
  replace,
  safeDown,
  safeFollow,
  safeInsert,
  safeRemove,
  safeRename,
  safeUp,
} from "../../src/facade/zipper/index.ts";
import type { State } from "../domain/zipper-oracle.ts";
import * as oracle from "../domain/zipper-oracle.ts";
import type { Rows } from "./zipper-arbitraries.ts";
import { name, rowsOfDepth, state, word } from "./zipper-arbitraries.ts";
import type { Subject } from "./zipper-subjects.ts";
import { agree, dataOf, treeOf, wayOf, zipperOf } from "./zipper-subjects.ts";

// Larger trees than the search has, and long series of edits.

interface Step {
  readonly kind: "down" | "up" | "remove" | "rename" | "insert" | "replace";
  readonly name: string;
  readonly rows: Rows;
}

/** One move or edit. Some kinds have no use for the name or the rows. */
const step: fc.Arbitrary<Step> = fc.record({
  kind: fc.constantFrom("down", "up", "remove", "rename", "insert", "replace"),
  name,
  rows: rowsOfDepth(1),
});

/** Does a step in Hodos and in the oracle, and says how it would be refused. */
const doBoth = ({ focused, state }: Subject, { kind, name, rows }: Step) => {
  const segment = posix.segment(name);
  const atTop = state.at === "";
  switch (kind) {
    case "down":
      return {
        result: safeDown(focused, segment),
        expected: oracle.down(state, name),
        code: "MissingEntry",
      };
    case "up":
      return {
        result: safeUp(focused),
        expected: oracle.up(state),
        code: "NoParent",
      };
    case "remove":
      return {
        result: safeRemove(focused),
        expected: oracle.remove(state),
        code: "NoParent",
      };
    case "rename":
      return {
        result: safeRename(focused, segment),
        expected: oracle.rename(state, name),
        code: atTop ? "NoParent" : "NameTaken",
      };
    case "insert":
      return {
        result: safeInsert(focused, segment, treeOf(rows)),
        expected: oracle.insert(state, name, rows),
        code: "NameTaken",
      };
    case "replace": {
      const result: SafeResult<typeof focused, never> = {
        success: true,
        data: replace(focused, treeOf(rows)),
      };
      return {
        result,
        expected: oracle.replace(state, rows),
        code: "none",
      };
    }
  }
};

await test("two Unicode forms of one letter are two names", () => {
  // One is a single character, and the other is "e" with an accent after it.
  const start: State = {
    rows: [
      ["", 0],
      ["/\u00e9", 1],
      ["/e\u0301", 2],
    ],
    at: "",
  };
  const top = zipperOf(start);
  const entries: ReadonlyArray<readonly [string, number]> = [
    ["\u00e9", 1],
    ["e\u0301", 2],
  ];
  for (const [name, value] of entries)
    assert.equal(extract(dataOf(safeDown(top, posix.segment(name)))), value);
});

await test("many moves and edits agree with the oracle", async () => {
  const run = (start: State, steps: ReadonlyArray<Step>) => {
    let subject: Subject = { focused: zipperOf(start), state: start };
    for (const each of steps) {
      const { result, expected, code } = doBoth(subject, each);
      agree(result, expected, code);
      if (result.success && expected !== undefined)
        subject = { focused: result.data, state: expected };
    }
  };
  const steps = fc.array(step, { maxLength: 30 });
  await fc.assert(fc.property(state, steps, run), { numRuns: 300 });
});

await test("following joined paths is following each", async () => {
  const compare = (
    start: State,
    first: Array<string>,
    second: Array<string>,
  ) => {
    const focused = zipperOf(start);
    const [one, two] = [wayOf(first), wayOf(second)];
    const middle = safeFollow(focused, one);
    const stepwise = middle.success ? safeFollow(middle.data, two) : middle;
    const joined = safeFollow(focused, append(one, two));
    const at = start.at + oracle.pathOf([...first, ...second]);
    const expected = oracle.has(start, at) ? { ...start, at } : undefined;
    agree(joined, expected, "MissingEntry");
    agree(stepwise, expected, "MissingEntry");
  };
  await fc.assert(fc.property(state, word, word, compare));
});
