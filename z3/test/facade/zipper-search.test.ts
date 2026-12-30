import assert from "node:assert/strict";
import { test } from "node:test";
import { append, posix } from "../../src/facade/index.ts";
import {
  children,
  extract,
  focus,
  safeDown,
  safeFollow,
  safeUp,
} from "../../src/facade/zipper/index.ts";
import * as oracle from "../domain/zipper-oracle.ts";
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
// `all` also has each of these zippers with an edit at the focus.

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

await test("down goes to a name, and up comes back", () => {
  for (const { focused, state } of all)
    for (const name of names) {
      const result = safeDown(focused, segment(name));
      agree(result, oracle.down(state, name), "MissingEntry");
      if (result.success) agree(safeUp(result.data), state, "NoParent");
    }
});

await test("up goes to the folder, and down comes back", () => {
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

await test("following joined paths is following one by one", () => {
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

await test("follow goes where the oracle has a row", () => {
  for (const { focused, state } of all)
    for (const word of words) {
      const at = state.at + oracle.pathOf(word);
      const expected = oracle.has(state, at) ? { ...state, at } : undefined;
      agree(safeFollow(focused, wayOf(word)), expected, "MissingEntry");
    }
});
