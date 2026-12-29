import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import { append, posix } from "../../src/facade/index.ts";
import {
  extend,
  extract,
  replace,
  safeDown,
  safeFollow,
  safeInsert,
  safeRemove,
  safeRename,
  safeUp,
} from "../../src/facade/zipper/index.ts";
import type { Row, State } from "./zipper-oracle.ts";
import * as oracle from "./zipper-oracle.ts";
import type { Posix, Subject } from "./zipper-subjects.ts";
import { agree, stateOf, treeOf, wayOf, zipperOf } from "./zipper-subjects.ts";

// Larger trees than the search has, and long series of edits. The generators
// build valid trees: the names of a folder are a shuffled part of a fixed
// list, so no two are the same and nothing is thrown away.

const pool = ["a", "A", "é", "e\u0301", "0", "10", "__proto__", "toString"];
const name = fc.constantFrom(...pool);
const word = fc.array(name, { maxLength: 4 });

type Rows = ReadonlyArray<Row>;

const under = (name: string, rows: Rows) =>
  rows.map(([path, value]): Row => [`/${name}${path}`, value]);

/** The rows of a tree that is at most `depth` levels deep below its top. */
const rowsOfDepth = (depth: number): fc.Arbitrary<Rows> => {
  const top = fc.integer().map((value): Row => ["", value]);
  if (depth === 0) return top.map(row => [row]);
  const below = rowsOfDepth(depth - 1);
  const named = (names: ReadonlyArray<string>) =>
    fc.tuple(...names.map(each => below.map(rows => under(each, rows))));
  const lists = fc.shuffledSubarray(pool, { maxLength: 5 }).chain(named);
  return fc.tuple(top, lists).map(([row, rows]) => [row, ...rows.flat()]);
};

/** A tree with the focus at any of its entries. */
const state: fc.Arbitrary<State> = rowsOfDepth(3).chain(rows =>
  fc
    .nat({ max: rows.length - 1 })
    .map(index => ({ rows, at: rows[index]?.[0] ?? "" })),
);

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
      const data = replace(focused, treeOf(rows));
      return {
        result: { success: true, data } as const,
        expected: oracle.replace(state, rows),
        code: "none",
      };
    }
  }
};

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

await test("extend agrees with the oracle and the laws", async () => {
  const tell = (focused: Posix<unknown>) => JSON.stringify(stateOf(focused));
  const length = (here: Posix<unknown>) => tell(here).length;
  const compare = (rows: Rows) => {
    const start = { rows, at: "" };
    const focused = zipperOf(start);
    const told = extend(focused, tell);
    const expected = oracle.extend(start, seen => JSON.stringify(seen));
    assert.deepEqual(stateOf(told), expected);
    assert.deepEqual(stateOf(extend(focused, extract)), start);
    assert.equal(extract(told), tell(focused));
    assert.deepEqual(
      stateOf(extend(told, length)),
      stateOf(extend(focused, here => length(extend(here, tell)))),
    );
  };
  await fc.assert(fc.property(rowsOfDepth(2), compare), { numRuns: 50 });
});
