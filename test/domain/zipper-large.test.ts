import assert from "node:assert/strict";
import { test } from "node:test";
import { none } from "../../src/domain/option.ts";
import type { Tree } from "../../src/domain/tree.ts";
import { entriesOf, entryOf, sizeOf, valueOf } from "../../src/domain/tree.ts";
import { edit, insert, remove, rename } from "../../src/domain/zipper-edits.ts";
import {
  atTop,
  children,
  down,
  enter,
  extract,
  follow,
  placesOf,
  replace,
  root,
  segments,
  top,
  up,
} from "../../src/domain/zipper.ts";
import type { Name } from "./small-trees.ts";
import { dataOf, present, segment, treeWith } from "./small-trees.ts";

// A tree so deep, or a folder so wide, that a function that calls itself for
// each level, or passes each entry as an argument, fills the stack.

// Node takes 120,000 arguments in one call, so a smaller folder would not
// show such a function.
const size = 200_000;
const name = segment("a");
const numbers = Array.from({ length: size }, (_, index) => index);

/** The top has the value `size`, and the entry at the bottom has 0. */
const deep = numbers.reduce<Tree<Name, number>>(
  (below, level) => treeWith(level + 1, [entryOf(name, below)]),
  treeWith(0, []),
);
const toBottom = numbers.map(() => name);
const bottom = present(follow(toBottom)(atTop(deep)));

const fileName = (index: number) => segment(`file ${String(index)}`);
const wide = treeWith(
  -1,
  numbers.map(index => entryOf(fileName(index), treeWith(index, []))),
);

await test("a zipper goes down and up 200,000 levels", () => {
  assert.equal(sizeOf(deep), size + 1);
  assert.equal(extract(bottom), 0);
  assert.equal(segments(bottom).length, size);
  assert.equal(placesOf(bottom).length, size);
  let current = bottom;
  for (const level of numbers) {
    current = present(up(current));
    assert.equal(extract(current), level + 1);
  }
  assert.equal(root(current), deep);
  assert.equal(root(bottom), deep);
});

await test("an edit 200,000 levels down reaches the root", () => {
  const edited = edit(() => 7)(bottom);
  assert.equal(extract(present(follow(toBottom)(top(edited)))), 7);
  const renamed = dataOf(rename(segment("b"))(edited));
  assert.deepEqual(follow(toBottom)(top(renamed)), none());
  const removed = dataOf(remove(edited));
  assert.equal(segments(removed).length, size - 1);
  assert.equal(sizeOf(root(removed)), size);
  const leaf = treeWith(3, []);
  const inserted = dataOf(insert(name, leaf)(bottom));
  assert.equal(sizeOf(root(inserted)), size + 2);
  assert.equal(extract(present(enter(0)(inserted))), 3);
  assert.deepEqual(children(inserted).map(extract), [3]);
  assert.equal(extract(replace(leaf)(bottom)), 3);
  assert.equal(sizeOf(root(replace(deep)(bottom))), size * 2 + 1);
});

await test("a folder with 200,000 entries works", () => {
  const whole = atTop(wide);
  assert.equal(children(whole).length, size);
  const last = present(down(fileName(size - 1))(whole));
  assert.equal(extract(last), size - 1);
  const edited = root(edit(() => 7)(last));
  const lastTree = entriesOf(edited).at(-1)?.tree;
  assert.ok(lastTree !== undefined);
  assert.equal(valueOf(lastTree), 7);
  assert.equal(sizeOf(root(dataOf(remove(last)))), size);
  const renamed = present(up(dataOf(rename(name)(last))));
  assert.equal(extract(present(down(name)(renamed))), size - 1);
  assert.equal(extract(present(enter(size - 1)(whole))), size - 1);
  const added = root(dataOf(insert(name, treeWith(8, []))(whole)));
  assert.equal(sizeOf(added), size + 2);
});
