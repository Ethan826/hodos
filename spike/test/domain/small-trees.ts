import assert from "node:assert/strict";
import type { Option } from "../../src/domain/option.ts";
import { isSome, none, some } from "../../src/domain/option.ts";
import * as posix from "../../src/domain/posix.ts";
import type { Result } from "../../src/domain/result.ts";
import type { Segment } from "../../src/domain/segment.ts";
import { textOf } from "../../src/domain/segment.ts";
import { segmentKinds } from "../../src/domain/tree-name.ts";
import type { Entry, Tree } from "../../src/domain/tree.ts";
import {
  entriesOf,
  entryAt,
  entryOf,
  makeTree,
  positionOf,
  positionOfKey,
  sizeOf,
  valueOf,
} from "../../src/domain/tree.ts";
import { name } from "./fixtures.ts";
import type { Row } from "./zipper-oracle.ts";
import * as oracle from "./zipper-oracle.ts";

// Every small tree, as the oracle's rows and as a value of Hodos.

/** The checked POSIX names used in the search. */
export type Name = Segment<"posix">;

/**
 * The names of the searched trees. `__proto__` is special for objects of
 * JavaScript, and an object lists a name such as `1` before the others.
 */
export const alphabet = ["b", "__proto__", "1"];

/** The searched trees have at most this many entries, the top included. */
export const size = 5;

/** A name that no searched tree has. Every object has a member called so. */
export const absent = "constructor";

/** The names to try in each tree. The edits put in `new`. */
export const tried = [...alphabet, "new", absent];

/** Checks a test name using the POSIX rules. */
export const segment = (text: string): Name => name(posix, text);

/** The value of an option that must have one. */
export const present = <A>(option: Option<A>): A => {
  assert.ok(isSome(option));
  return option.value;
};

/** The value of a result that must be a success. */
export const dataOf = <A>(result: Result<A, unknown>): A => {
  assert.ok("success" in result);
  return result.success;
};

/** Makes a tree of POSIX names that must be valid. */
export const treeWith = (
  value: number,
  entries: ReadonlyArray<Entry<Name, number>>,
): Tree<Name, number> =>
  dataOf(makeTree({ kind: segmentKinds.posix, value, entries }));

/** Builds a Hodos tree from the oracle's rows in their given order. */
export const treeOf = (rows: ReadonlyArray<Row>): Tree<Name, number> => {
  const state = { rows, at: "" };
  const [top] = rows;
  assert.ok(top !== undefined);
  const entryFor = (text: string) =>
    entryOf(segment(text), treeOf(oracle.rowsAt(state, "/" + text)));
  return treeWith(top[1], oracle.namesBelow(state, "").map(entryFor));
};

/** Reads each full path and value of a tree, without a zipper. */
export const rowsOf = (
  tree: Tree<Name, number>,
  path = "",
): ReadonlyArray<Row> => {
  const rowsBelow = (entry: Entry<Name, number>) =>
    rowsOf(entry.tree, `${path}/${textOf(entry.name)}`);
  return [[path, valueOf(tree)], ...entriesOf(tree).flatMap(rowsBelow)];
};

/** Makes every searched tree, as rows. Only a search needs them. */
export const everyRows = () => oracle.everyTree(alphabet, size);

/** A small tree that the edits put in. No searched tree has its values. */
export const graft: ReadonlyArray<Row> = [
  ["", 70],
  ["/1", 71],
  ["/b", 72],
  ["/b/new", 73],
];

/** Every object that a value holds behind a symbol or a name. */
export const objectsIn = (value: unknown): ReadonlyArray<object> => {
  if (typeof value !== "object" || value === null) return [];
  const readProperty = (key: PropertyKey): unknown => Reflect.get(value, key);
  const inside = Reflect.ownKeys(value).map(readProperty);
  return [value, ...inside.flatMap(objectsIn)];
};

/** Checks that no part of a value, however deep, can be changed. */
export const assertFrozen = (value: unknown): void => {
  const open = objectsIn(value).filter(object => !Object.isFrozen(object));
  assert.deepEqual(open, []);
};

/** Checks what a tree works out once: each index, and the size. */
export const checkDerived = (tree: Tree<Name, number>): void => {
  const entries = entriesOf(tree);
  entries.forEach((entry, position) => {
    assert.deepEqual(positionOf(entry.name)(tree), some(position));
    assert.deepEqual(entryAt(position)(tree), some(entry));
    checkDerived(entry.tree);
  });
  const paths = rowsOf(tree).map(([path]) => path);
  for (const text of tried)
    if (!paths.includes("/" + text)) {
      assert.deepEqual(positionOf(segment(text))(tree), none());
      assert.deepEqual(positionOfKey(segment(text))(tree), none());
    }
  assert.deepEqual(entryAt(entries.length)(tree), none());
  assert.equal(sizeOf(tree), paths.length);
};
