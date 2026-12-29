import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { Schema } from "effect";
import type { SafeResult } from "../../src/facade/zipper/index.ts";
import {
  edit,
  extend,
  extract,
  safeTraverse,
  traverseAsync,
  zipper,
} from "../../src/facade/zipper/index.ts";
import { repository } from "./lint-fixtures.ts";
import type { Posix } from "./zipper-lean.fixtures.ts";
import {
  buildTree,
  placesIn,
  positionsOf,
  writeZipper,
} from "./zipper-lean.fixtures.ts";

// Compares `traverse` and `edit` with the model in Lean. `taken` in the file
// is the order of the effects. Here it is compared with the calls of the step,
// so a library that calls the step for every entry first does not pass.

const Position = Schema.Array(Schema.Number);
const Positions = Schema.Array(Position);
const Place = Schema.Struct({
  at: Position,
  taken: Positions,
  values: Schema.Array(Schema.Number),
  counted: Schema.Unknown,
  succeeds: Schema.Unknown,
  fails: Schema.Array(
    Schema.Struct({ at: Position, error: Position, taken: Positions }),
  ),
  edit: Schema.Unknown,
});
const Answers = Schema.Struct({
  cases: Schema.Array(
    Schema.Struct({
      tree: Schema.Unknown,
      wf: Schema.Boolean,
      places: Schema.Array(Place),
    }),
  ),
});

const text = readFileSync(
  join(repository, "proofs/zipper/comparison-2.json"),
  "utf8",
);
const answers: unknown = JSON.parse(text);
const isAnswers = Schema.is(Answers);
assert.ok(isAnswers(answers));
const good = answers.cases.filter(({ wf }) => wf);

const add = (value: number) => value + 5;

interface Entry {
  readonly position: ReadonlyArray<number>;
  readonly value: number;
}

/** Puts the position of each entry beside its value, before the traversal. */
const mark = (focused: Posix<number>): Posix<Entry> =>
  extend(focused, here => ({
    position: positionsOf(here),
    value: extract(here),
  }));

/** Every place of every tree that the library can build, with its answers. */
const everyPlace = good.flatMap(({ tree, places }) => {
  const built = buildTree(tree);
  assert.ok(built.success);
  const actual = placesIn(zipper(built.data));
  assert.equal(actual.length, places.length);
  return actual.flatMap((focused, index) => {
    const expected = places[index];
    return expected === undefined ? [] : [{ focused, expected }];
  });
});

await test("traverse and edit answer as the model does", () => {
  for (const { focused, expected } of everyPlace) {
    assert.deepEqual(positionsOf(focused), expected.at);
    const called: Array<Entry> = [];
    const countCalls = (entry: Entry): SafeResult<number, never> => ({
      success: true,
      data: called.push(entry) - 1,
    });
    const counted = safeTraverse(mark(focused), countCalls);
    assert.ok(counted.success);
    assert.deepEqual(writeZipper(counted.data), expected.counted);
    assert.deepEqual(
      called.map(({ position }) => position),
      expected.taken,
    );
    assert.deepEqual(
      called.map(({ value }) => value),
      expected.values,
    );
    const succeed = (value: number) =>
      ({ success: true, data: add(value) }) as const;
    const succeeded = safeTraverse(focused, succeed);
    assert.ok(succeeded.success);
    assert.deepEqual(writeZipper(succeeded.data), expected.succeeds);
    assert.deepEqual(writeZipper(edit(focused, add)), expected.edit);
  }
  assert.equal(everyPlace.length, 1442);
});

const isAt = (bad: ReadonlyArray<number>, { position }: Entry) =>
  position.join() === bad.join() && position.length === bad.length;

await test("no step is called after one that fails", async () => {
  let runs = 0;
  for (const { focused, expected } of everyPlace) {
    const marked = mark(focused);
    for (const { at, error, taken } of expected.fails) {
      const called: Array<ReadonlyArray<number>> = [];
      const step = (
        entry: Entry,
      ): SafeResult<number, ReadonlyArray<number>> => {
        called.push(entry.position);
        return isAt(at, entry)
          ? { success: false, error: entry.position }
          : { success: true, data: entry.value };
      };
      assert.deepEqual(safeTraverse(marked, step), { success: false, error });
      assert.deepEqual(called, taken);
      // The same with promises, one at a time.
      called.length = 0;
      const [outcome] = await Promise.allSettled([
        traverseAsync(marked, entry => {
          const result = step(entry);
          return result.success
            ? Promise.resolve(result.data)
            : Promise.reject(new Error(`at ${result.error.join()}`));
        }),
      ]);
      assert.ok(outcome.status === "rejected");
      assert.equal(String(outcome.reason), `Error: at ${error.join()}`);
      assert.deepEqual(called, taken);
      runs += 1;
    }
  }
  // Counted in the file without this test. All 2,770 places have 10,850.
  assert.equal(runs, 5_586);
});
