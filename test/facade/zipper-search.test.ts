import assert from "node:assert/strict";
import { test } from "node:test";
import { append, posix } from "../../src/facade/index.ts";
import {
  children,
  extend,
  extract,
  focus,
  map,
  safeDown,
  safeFollow,
  safeUp,
} from "../../src/facade/zipper/index.ts";
import * as oracle from "./zipper-oracle.ts";
import type { Posix } from "./zipper-subjects.ts";
import {
  absent,
  agree,
  alphabet,
  dataOf,
  pathTo,
  plainSubjects,
  rowsOf,
  size,
  stateOf,
  subjects,
  wayOf,
} from "./zipper-subjects.ts";

// Each test looks at every tree with at most `size` entries, the top
// included, whose names come from `alphabet`, with the focus at each entry.
// `all` also has each of these zippers with an edit at the focus. The numbers
// in the names of the tests are those of the statements about zippers.

const names = [...alphabet, "new", absent];
const segment = posix.segment;
const all = subjects(size);
const plain = plainSubjects(size);

await test("the search covers every tree up to its bound", () => {
  // Counted by hand: with three names there are 1, 3, 15, 87, and 549 trees
  // of exactly 1 to 5 entries.
  assert.equal(oracle.everyTree(alphabet, size).length, 655);
  assert.equal(plain.length, 1 + 3 * 2 + 15 * 3 + 87 * 4 + 549 * 5);
  // All but the 655 zippers at a top also have a variant with a new name.
  assert.equal(all.length, 4 * plain.length - 655);
  const written = plain.map(({ state }) => JSON.stringify(state));
  assert.equal(new Set(written).size, written.length);
});

await test("a zipper has the rows and the focus that it was built from", () => {
  for (const { focused, state } of all) {
    assert.deepEqual(stateOf(focused), state);
    assert.deepEqual(rowsOf(focus(focused)), oracle.rowsAt(state, state.at));
    const below = children(focused).map(stateOf);
    const expected = oracle
      .namesBelow(state, state.at)
      .map(name => ({ ...state, at: `${state.at}/${name}` }));
    assert.deepEqual(below, expected);
  }
});

await test("S1, S3, S4: down goes to a name, and up comes back", () => {
  for (const { focused, state } of all)
    for (const name of names) {
      const result = safeDown(focused, segment(name));
      agree(result, oracle.down(state, name), "MissingEntry");
      if (result.success) agree(safeUp(result.data), state, "NoParent");
    }
});

await test("S2, S3, S4: up goes to the folder, and down comes back", () => {
  for (const { focused, state } of all) {
    const result = safeUp(focused);
    agree(result, oracle.up(state), "NoParent");
    const name = oracle.namesIn(state.at).at(-1);
    if (result.success && name !== undefined)
      agree(safeDown(result.data, segment(name)), state, "MissingEntry");
  }
});

/** Every list of at most two names. */
const words = [
  [],
  ...names.map(name => [name]),
  ...names.flatMap(first => names.map(second => [first, second])),
];

await test("S5: following joined paths is following one by one", () => {
  assert.equal(words.length, 1 + 5 + 25);
  const ways = words.map(wayOf);
  const pairs = ways.flatMap(first =>
    ways.map(second => ({ first, second, both: append(first, second) })),
  );
  const seen = (result: ReturnType<typeof safeFollow<"posix", number>>) =>
    result.success
      ? pathTo(result.data) + String(extract(result.data))
      : result.error.code;
  for (const { focused, state } of plain) {
    assert.deepEqual(stateOf(dataOf(safeFollow(focused, posix.empty))), state);
    for (const { first, second, both } of pairs) {
      const middle = safeFollow(focused, first);
      const stepwise = middle.success
        ? safeFollow(middle.data, second)
        : middle;
      assert.equal(seen(safeFollow(focused, both)), seen(stepwise));
    }
  }
});

await test("S5: follow goes where the oracle has a row", () => {
  for (const { focused, state } of all)
    for (const word of words) {
      const at = state.at + oracle.pathOf(word);
      const expected = oracle.has(state, at) ? { ...state, at } : undefined;
      agree(safeFollow(focused, wayOf(word)), expected, "MissingEntry");
    }
});

/** Tells everything that can be seen from a place, so it can hide nothing. */
const tellAll = (focused: Posix<unknown>) => JSON.stringify(stateOf(focused));

await test("S8: extend gives each entry what is seen from there", () => {
  for (const { focused, state } of all) {
    const expected = oracle.extend(state, seen => JSON.stringify(seen));
    assert.deepEqual(stateOf(extend(focused, tellAll)), expected);
  }
});

await test("S9: extend and extract are a comonad, and map is an extend", () => {
  for (const { focused, state } of plain) {
    assert.deepEqual(stateOf(extend(focused, extract)), state);
    const told = extend(focused, tellAll);
    assert.equal(extract(told), tellAll(focused));
    assert.deepEqual(
      stateOf(extend(told, tellAll)),
      stateOf(extend(focused, here => tellAll(extend(here, tellAll)))),
    );
    const change = (value: number) => `value ${String(value)}`;
    const mapped = stateOf(map(focused, change));
    assert.deepEqual(
      mapped,
      stateOf(extend(focused, here => change(extract(here)))),
    );
    const rows = state.rows.map(([path, value]) => [path, change(value)]);
    assert.deepEqual(mapped, { ...state, rows });
  }
});
