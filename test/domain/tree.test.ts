import assert from "node:assert/strict";
import { test } from "node:test";
import { missingEntry, repeatedName } from "../../src/domain/invalid-zipper.ts";
import { notAName } from "../../src/domain/name-kind.ts";
import { some } from "../../src/domain/option.ts";
import * as posix from "../../src/domain/posix.ts";
import { fail, succeed } from "../../src/domain/result.ts";
import { textOf } from "../../src/domain/segment.ts";
import * as win32 from "../../src/domain/win32-names.ts";
import { addEntry, dropEntry, setEntry } from "../../src/domain/tree-edits.ts";
import { segmentKinds } from "../../src/domain/tree-name.ts";
import {
  entriesOf,
  entryOf,
  isAnyTree,
  isTree,
  makeTree,
  positionOf,
  setValue,
  sizeOf,
  valueOf,
} from "../../src/domain/tree.ts";
import { name } from "./fixtures.ts";
import type { Name } from "./small-trees.ts";
import {
  absent,
  alphabet,
  checkDerived,
  dataOf,
  everyRows,
  graft,
  objectsIn,
  rowsOf,
  segment,
  treeOf,
  treeWith,
} from "./small-trees.ts";

/** Whether no part of a value, however deep, can be changed. */
const assertFrozen = (value: unknown) => {
  const open = objectsIn(value).filter(object => !Object.isFrozen(object));
  assert.deepEqual(open, []);
};

const kind = segmentKinds.posix;
const leaf = treeWith(0, []);

await test("the index of names and the size are right in every tree", () => {
  const searched = everyRows();
  assert.equal(searched.length, 655);
  for (const rows of searched) {
    const tree = treeOf(rows);
    assert.deepEqual(rowsOf(tree), rows);
    checkDerived(tree);
  }
});

await test("each change of a list of entries changes only what it says", () => {
  const entries = alphabet.map((text, value) =>
    entryOf(segment(text), treeWith(value, [])),
  );
  const folder = treeWith(9, entries);
  const added = treeOf(graft);
  const check = (
    tree: typeof folder,
    value: number,
    expected: typeof entries,
  ) => {
    checkDerived(tree);
    assert.equal(valueOf(tree), value);
    assert.deepEqual(entriesOf(tree), expected);
    // The same tree, made at once, has the same index and size.
    assert.deepEqual(tree, treeWith(value, [...expected]));
    assertFrozen(tree);
  };
  entries.forEach(({ name: old }, position) => {
    for (const text of ["new", absent, textOf(old)]) {
      const entry = entryOf(segment(text), added);
      const expected = entries.map((kept, index) =>
        index === position ? entry : kept,
      );
      check(setEntry(position, entry)(folder), 9, expected);
    }
    const others = entries.filter((_, index) => index !== position);
    check(dropEntry(position)(folder), 9, others);
  });
  const entry = entryOf(segment("new"), added);
  check(addEntry(entry)(folder), 9, [...entries, entry]);
  check(setValue(2)(folder), 2, entries);
  check(folder, 9, entries);
});

await test("a tree in which a name comes twice cannot be made", () => {
  for (const first of alphabet)
    for (const second of alphabet)
      for (const third of alphabet) {
        const texts = [first, second, third];
        const entries = texts.map(text => entryOf(segment(text), leaf));
        const made = makeTree({ kind, value: 0, entries });
        const position = texts.findIndex(
          (text, index) => texts.lastIndexOf(text) !== index,
        );
        if (position < 0) checkDerived(dataOf(made));
        else assert.deepEqual(made, fail(repeatedName(position)));
      }
});

await test("names that differ in letter case or Unicode form are apart", () => {
  const texts = ["\u00e9", "e\u0301", "\u00c9", "a", "A"];
  const entries = texts.map(text => entryOf(segment(text), leaf));
  const tree = treeWith(0, entries);
  checkDerived(tree);
  assert.deepEqual(positionOf(segment("A"))(tree), some(4));
  assert.deepEqual(positionOf(segment("e\u0301"))(tree), some(1));
});

await test("any value is kept as it is", () => {
  const list = [[1]];
  for (const value of [undefined, null, list, Number.NaN]) {
    const made = dataOf(makeTree({ kind, value, entries: [] }));
    assert.ok(Object.is(valueOf(made), value));
    assert.ok(Object.is(valueOf(setValue(value)(made)), value));
  }
  assert.equal(Object.isFrozen(list), false);
});

await test("a tree is known by the kind of its names", () => {
  assert.ok(isTree(kind)(leaf));
  assert.equal(isTree(segmentKinds.win32)(leaf), false);
  const others = [undefined, null, 1, "a", {}, [], { ...kind }];
  for (const other of others) {
    assert.equal(isAnyTree(other), false);
    assert.equal(isTree(kind)(other), false);
  }
});

await test("a kind admits the names of its own target only", () => {
  const own = segment("a");
  assert.deepEqual(kind.admit(own), succeed(own));
  for (const other of ["a", undefined, null, dataOf(win32.segment("a")), leaf])
    assert.deepEqual(kind.admit(other), fail(notAName()));
  assert.ok(kind.isSame(own, name(posix, "a")));
  assert.equal(kind.isSame(own, segment("A")), false);
});

await test("the failure of a missing entry has only its tag", () => {
  assert.deepEqual(missingEntry(), { _tag: "MissingEntry" });
});

await test("nothing in a tree can be changed", () => {
  const objects = objectsIn(treeOf(graft));
  // Each of the 4 trees has 5 objects, and each of the 3 entries has 3:
  // the entry, its name, and the data of the name.
  assert.equal(objects.length, 4 * 5 + 3 * 3);
  assertFrozen(treeOf(graft));
});

await test("a supplied entry cannot change the tree through an alias", () => {
  const originalName = segment("original");
  const otherName = segment("changed");
  const entry = { name: originalName, tree: leaf };
  const made = treeWith(9, [entry]);
  assert.throws(() => {
    entry.name = otherName;
  }, TypeError);
  assert.deepEqual(positionOf(originalName)(made), some(0));
});

await test("a tree can be 100,000 levels deep", () => {
  const size = 100_000;
  const numbers = Array.from({ length: size }, (_, index) => index);
  const deep = numbers.reduce(
    below => treeWith(1, [entryOf(segment("a"), below)]),
    leaf,
  );
  assert.equal(sizeOf(deep), size + 1);
});

await test("a folder can have 200,000 entries, also after a change", () => {
  // Node still takes 120,000 arguments in one call, so 100,000 entries would
  // not show a function that passes each entry as an argument.
  const size = 200_000;
  const numbers = Array.from({ length: size }, (_, index) => index);
  const nameAt = (index: number) => segment(`file ${String(index)}`);
  const wide = treeWith(
    1,
    numbers.map(index => entryOf(nameAt(index), leaf)),
  );
  assert.equal(sizeOf(wide), size + 1);
  const isLast = (name: Name, position: number, tree: typeof wide) => {
    assert.equal(sizeOf(tree), entriesOf(tree).length + 1);
    assert.equal(entriesOf(tree).length, position + 1);
    assert.deepEqual(positionOf(name)(tree), some(position));
  };
  const last = nameAt(size - 1);
  const added = segment("new");
  isLast(last, size - 1, wide);
  isLast(last, size - 1, setValue(2)(wide));
  isLast(last, size - 2, dropEntry(0)(wide));
  isLast(added, size, addEntry(entryOf(added, leaf))(wide));
  isLast(added, size - 1, setEntry(size - 1, entryOf(added, leaf))(wide));
});
