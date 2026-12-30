import assert from "node:assert/strict";
import { test } from "node:test";
import type { Tree } from "../../src/domain/tree.ts";
import { entryOf, sizeOf, valueOf } from "../../src/domain/tree.ts";
import { atTop, down, extract, root } from "../../src/domain/zipper.ts";
import { map } from "../../src/domain/zipper-extend.ts";
import { fill, valuesOf } from "../../src/domain/zipper-rebuild.ts";
import type { Name } from "./small-trees.ts";
import {
  assertFrozen,
  checkDerived,
  present,
  segment,
  treeWith,
} from "./small-trees.ts";
import { plainSubjects, stateOf, subjects } from "./small-zippers.ts";

// The values of a whole tree as a list, and a tree with other values. The
// search looks at every small tree with the focus at each entry.

await test("the values come in reading order, from the top", () => {
  for (const { focused, state } of subjects)
    assert.deepEqual(
      valuesOf(focused),
      state.rows.map(([, value]) => value),
    );
});

await test("fill puts one value at each entry, and keeps the rest", () => {
  for (const { focused, state } of subjects) {
    const numbers = state.rows.map((_, index) => 100 + index);
    const filled = fill(focused, numbers);
    const rows = state.rows.map(([path], index) => [path, 100 + index]);
    assert.deepEqual(stateOf(filled), { rows, at: state.at });
    checkDerived(root(filled));
  }
});

await test("a rebuilt zipper cannot be changed", () => {
  for (const { focused } of plainSubjects.slice(0, 100))
    assertFrozen(map((value: number) => value)(focused));
});

// Node takes 120,000 arguments in one call, so a smaller folder would not
// show a function that passes each entry as an argument.
const size = 200_000;
const numbers = Array.from({ length: size }, (_, index) => index);
const add = (value: number) => value + 1;

await test("map changes 200,000 levels", () => {
  const name = segment("a");
  const deep = numbers.reduce<Tree<Name, number>>(
    below => treeWith(1, [entryOf(name, below)]),
    treeWith(1, []),
  );
  const mapped = map(add)(atTop(deep));
  assert.equal(sizeOf(root(mapped)), size + 1);
  const values = valuesOf(mapped);
  assert.equal(values.length, size + 1);
  assert.ok(values.every(value => value === 2));
});

await test("map changes a folder with 200,000 entries", () => {
  const nameAt = (index: number) => segment("f" + String(index));
  const wide = treeWith(
    1,
    numbers.map(index => entryOf(nameAt(index), treeWith(index, []))),
  );
  const mapped = map(add)(atTop(wide));
  assert.equal(valueOf(root(mapped)), 2);
  assert.equal(extract(present(down(nameAt(size - 1))(mapped))), size);
});
