import assert from "node:assert/strict";
import { test } from "node:test";
import { posix, textOf } from "../../src/facade/index.ts";
import type { SafeResult } from "../../src/facade/zipper/index.ts";
import {
  extend,
  extract,
  map,
  replace,
  root,
  safeDown,
  safeFollow,
  safeInsert,
  safeRemove,
  safeRename,
  safeUp,
  segments,
  zipper,
} from "../../src/facade/zipper/index.ts";
import type { Nav } from "../../test/facade/zipper-nav.ts";
import { go, join, reduce } from "../../test/facade/zipper-nav.ts";
import type { Place, Posix } from "./zipper-lean.fixtures.ts";
import {
  buildTree,
  placesIn,
  positionsOf,
  readAnswers,
  view,
  writeEdit,
  writeTree,
  writeZipper,
} from "./zipper-lean.fixtures.ts";

// Compares the library with the model that the proofs in Lean are about. The
// model wrote its answers for every tree with at most four entries, two names
// and two values. The proofs say that the model is right, and this says that
// the library does what the model does, on these trees.

const answers = readAnswers();
const names = ["a", "b"];
const words = ["", "a", "b", "a/a", "a/b", "b/a", "b/b"];

const isWellFormed = ({ wf }: { readonly wf: boolean }) => wf;
const good = answers.cases.filter(isWellFormed);

const namesIn = (word: string) => (word === "" ? [] : word.split("/"));

const navOf = (key: string): Nav => {
  const [ups = "", word = ""] = key.split("|");
  return { ups: Number(ups), names: namesIn(word) };
};
const keyOf = ({ ups, names }: Nav) => `${String(ups)}|${names.join("/")}`;
const upward = ["1|", "2|"].flatMap(ups => words.map(word => ups + word));

const table = <A>(
  keys: ReadonlyArray<string>,
  answer: (key: string) => A,
): Readonly<Record<string, A>> =>
  Object.fromEntries(keys.map(key => [key, answer(key)]));

const given = buildTree(answers.given);
assert.ok(given.success);
const givenTree = given.data;

/** Writes where a move ends, and checks that it left the tree as it was. */
const writeMove =
  (start: Posix<number>) => (result: SafeResult<Posix<number>, unknown>) => {
    if (!result.success) return null;
    assert.deepEqual(
      writeTree(root(result.data)),
      writeTree(root(start)),
      "a move changed the tree",
    );
    return positionsOf(result.data);
  };

/** What the library answers at a place, in the form of the file. */
const answersAt = (focused: Posix<number>): Place => {
  const move = writeMove(focused);
  const changed = upward.filter(key => {
    const nav = navOf(key);
    return keyOf(reduce(focused, nav)) !== key;
  });
  return {
    at: positionsOf(focused),
    path: segments(focused).map(textOf),
    extract: extract(focused),
    up: move(safeUp(focused)),
    down: table(names, name => move(safeDown(focused, posix.segment(name)))),
    follow: table(words, word =>
      move(safeFollow(focused, posix.directoryFrom(namesIn(word)))),
    ),
    go: table(upward, key => move(go(focused, navOf(key)))),
    reduce: table(changed, key => keyOf(reduce(focused, navOf(key)))),
    extend: writeZipper(extend(focused, view)),
    map: writeZipper(map(focused, value => value + 5)),
    replace: writeZipper(replace(focused, givenTree)),
    insert: table(names, name =>
      writeEdit(safeInsert(focused, posix.segment(name), givenTree)),
    ),
    remove: writeEdit(safeRemove(focused)),
    rename: table(names, name =>
      writeEdit(safeRename(focused, posix.segment(name))),
    ),
  };
};

/** The number of answers in a field: one, or one for each name or path. */
const countOf = (field: unknown): number =>
  typeof field === "object" && field !== null && !Array.isArray(field)
    ? Object.keys(field).length
    : 1;

await test("the library answers as the model does at every place", () => {
  let places = 0;
  const counts: Record<string, number> = {};
  for (const { tree, places: expected } of good) {
    const source = JSON.stringify(tree);
    const built = buildTree(tree);
    assert.ok(built.success);
    const actual = placesIn(zipper(built.data)).map(answersAt);
    assert.equal(actual.length, expected.length);
    actual.forEach((answer, index) => {
      const wanted = expected[index];
      assert.ok(wanted !== undefined);
      assert.deepEqual(Object.keys(answer), Object.keys(wanted));
      for (const [name, field] of Object.entries(answer)) {
        assert.deepEqual(
          field,
          wanted[name],
          `${name} at ${JSON.stringify(wanted["at"])} of ${source}`,
        );
        counts[name] = (counts[name] ?? 0) + countOf(field);
      }
    });
    places += actual.length;
  }
  assert.equal(places, 1442);
  const each = { at: 1, path: 1, extract: 1, up: 1, down: 2, follow: 7 };
  const edits = { map: 1, replace: 1, insert: 2, remove: 1, rename: 2 };
  const perPlace = { ...each, go: 14, extend: 1, ...edits };
  const { reduce: reduced = 0, ...others } = counts;
  assert.deepEqual(
    others,
    Object.fromEntries(
      Object.entries(perPlace).map(([name, count]) => [name, count * places]),
    ),
  );
  // Counted in the file without this test.
  assert.equal(reduced, 4824);
});

await test("every tree with a repeated name is refused", () => {
  const bad = answers.cases.filter(({ wf }) => !wf);
  assert.equal(bad.length, 336);
  assert.equal(good.length, 378);
  for (const { tree } of bad) {
    const built = buildTree(tree);
    assert.ok(!built.success);
    assert.equal(built.error.code, "RepeatedName");
  }
});

await test("the tests join moves as the model does", () => {
  assert.equal(answers.products.length, 21 * 21);
  for (const [first, second, product] of answers.products)
    assert.equal(keyOf(join(navOf(first), navOf(second))), product);
});
