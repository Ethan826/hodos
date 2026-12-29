import assert from "node:assert/strict";
import { test } from "node:test";
import { pipe } from "../../src/domain/flow.ts";
import { isSome, none } from "../../src/domain/option.ts";
import * as posix from "../../src/domain/posix.ts";
import { textOf } from "../../src/domain/segment.ts";
import { entriesOf, isAnyTree, valueOf } from "../../src/domain/tree.ts";
import { edit, remove } from "../../src/domain/zipper-edits.ts";
import {
  atTop,
  children,
  down,
  enter,
  extract,
  focusOf,
  follow,
  isAnyZipper,
  placesOf,
  root,
  top,
  up,
} from "../../src/domain/zipper.ts";
import { names } from "./fixtures.ts";
import {
  alphabet,
  assertFrozen,
  dataOf,
  graft,
  objectsIn,
  present,
  rowsOf,
  segment,
  size,
  treeOf,
  treeWith,
  tried,
} from "./small-trees.ts";
import {
  agreeMove,
  plainSubjects,
  stateOf,
  subjects,
} from "./small-zippers.ts";
import * as oracle from "./zipper-oracle.ts";

// Each test looks at every tree with at most `size` entries, with the focus
// at each entry. `subjects` also has these zippers with an edit at the focus.

/** The subjects with few entries, for a test that looks at every part. */
const small = subjects.filter(({ state }) => state.rows.length <= 7);

await test("the search covers every tree up to its bound", () => {
  // Counted by hand: with three names there are 1, 3, 15, 87, and 549 trees
  // of exactly 1 to 5 entries.
  assert.equal(oracle.everyTree(alphabet, size).length, 655);
  assert.equal(plainSubjects.length, 1 + 3 * 2 + 15 * 3 + 87 * 4 + 549 * 5);
  // All but the 655 zippers at a top also have a variant with a new name.
  assert.equal(subjects.length, 4 * plainSubjects.length - 655);
  const written = plainSubjects.map(({ state }) => JSON.stringify(state));
  assert.equal(new Set(written).size, written.length);
});

await test("a zipper has the tree and the focus that it was built from", () => {
  for (const { focused, state } of subjects) {
    assert.deepEqual(stateOf(focused), state);
    const seen = oracle.rowsAt(state, state.at);
    assert.deepEqual(rowsOf(focusOf(focused)), seen);
    assert.equal(extract(focused), seen[0]?.[1]);
  }
});

await test("children and enter go to each entry below, in order", () => {
  for (const { focused, state } of subjects) {
    const expected = oracle
      .namesBelow(state, state.at)
      .map(name => ({ ...state, at: `${state.at}/${name}` }));
    const below = children(focused);
    assert.deepEqual(below.map(stateOf), expected);
    const entered = below.map((_, index) => present(enter(index)(focused)));
    assert.deepEqual(entered.map(stateOf), expected);
    for (const outside of [below.length, -1, 0.5, Number.NaN])
      assert.deepEqual(enter(outside)(focused), none());
  }
});

await test("enter ignores numeric properties outside the list", () => {
  const [entry] = children(atTop(treeOf(graft)));
  assert.ok(entry !== undefined);
  const outside = { name: segment("outside"), tree: focusOf(entry) };
  const entries = Object.assign([], { [-1]: outside, [0.5]: outside });
  const zipper = atTop(treeWith(0, entries));
  assert.deepEqual(enter(-1)(zipper), none());
  assert.deepEqual(enter(0.5)(zipper), none());
});

await test("down goes to a name, and up comes back", () => {
  for (const { focused, state } of subjects)
    for (const name of tried) {
      const expected = oracle.down(state, name);
      const moved = down(segment(name))(focused);
      agreeMove(moved, expected);
      if (expected !== undefined) agreeMove(up(present(moved)), state);
    }
});

await test("up goes to the folder with the edit, and down comes back", () => {
  for (const { focused, state } of subjects) {
    const expected = oracle.up(state);
    const moved = up(focused);
    agreeMove(moved, expected);
    const name = oracle.namesIn(state.at).at(-1);
    if (expected !== undefined && name !== undefined)
      agreeMove(down(segment(name))(present(moved)), state);
  }
});

await test("up after descending returns the original zipper", () => {
  for (const { focused } of subjects) {
    for (const child of children(focused))
      assert.equal(present(up(child)), focused);
    for (const [index, { name }] of entriesOf(focusOf(focused)).entries()) {
      const byName = pipe(focused, down(name), present);
      const byIndex = pipe(focused, enter(index), present);
      assert.equal(present(up(byName)), focused, "after down");
      assert.equal(present(up(byIndex)), focused, "after enter");
    }
  }
});

/** Every list of at most two names. */
const words = [
  [],
  ...tried.map(name => [name]),
  ...tried.flatMap(first => tried.map(second => [first, second])),
];

await test("follow goes where the oracle has a row", () => {
  assert.equal(words.length, 1 + 5 + 25);
  for (const { focused, state } of subjects)
    for (const word of words) {
      const at = state.at + oracle.pathOf(word);
      const expected = oracle.has(state, at) ? { ...state, at } : undefined;
      agreeMove(follow(names(posix, word))(focused), expected);
    }
});

await test("top and root have every edit, and top stays at a top", () => {
  for (const { focused, state } of subjects) {
    const highest = top(focused);
    assert.deepEqual(stateOf(highest), { ...state, at: "" });
    assert.deepEqual(up(highest), none());
    assert.equal(top(highest), highest);
    assert.deepEqual(rowsOf(root(focused)), rowsOf(focusOf(highest)));
  }
});

await test("placesOf lists the ways up from the nearest", () => {
  const deep = treeOf([
    ["", 0],
    ["/x", 1],
    ["/a", 2],
    ["/a/b", 3],
  ]);
  const bottom = present(follow(names(posix, ["a", "b"]))(atTop(deep)));
  const seen = placesOf(bottom).map(({ above, position, name }) => [
    textOf(name),
    position,
    extract(above),
  ]);
  assert.deepEqual(seen, [
    ["b", 0, 2],
    ["a", 1, 0],
  ]);
  assert.deepEqual(placesOf(atTop(treeOf(graft))), []);
});

await test("a move leaves the zipper and the tree as they were", () => {
  const whole = treeOf(graft);
  const start = atTop(whole);
  const before = stateOf(start);
  const moved = present(down(segment("b"))(start));
  assert.equal(extract(moved), 72);
  assert.deepEqual(stateOf(start), before);
  assert.equal(valueOf(whole), 70);
  assert.equal(root(moved), whole);
});

await test("a zipper and a tree are not taken for each other", () => {
  const whole = treeOf(graft);
  assert.ok(isAnyZipper(atTop(whole)));
  assert.equal(isAnyTree(atTop(whole)), false);
  for (const other of [whole, undefined, null, 1, "a", {}, []])
    assert.equal(isAnyZipper(other), false);
});

await test("nothing in a zipper can be changed, also after an edit", () => {
  const start = present(down(segment("b"))(atTop(treeOf(graft))));
  assert.ok(objectsIn(start).length > 30);
  for (const { focused } of small) {
    assertFrozen(focused);
    assertFrozen(edit(() => 1)(focused));
    const above = up(focused);
    if (isSome(above)) {
      assertFrozen(above.value);
      assertFrozen(dataOf(remove(focused)));
    }
  }
});
