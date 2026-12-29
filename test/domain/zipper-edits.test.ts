import assert from "node:assert/strict";
import { test } from "node:test";
import { nameTaken, noParent } from "../../src/domain/invalid-zipper.ts";
import { edit, insert, remove, rename } from "../../src/domain/zipper-edits.ts";
import {
  atTop,
  down,
  focusOf,
  follow,
  replace,
  root,
  up,
} from "../../src/domain/zipper.ts";
import * as posix from "../../src/domain/posix.ts";
import { names } from "./fixtures.ts";
import {
  checkDerived,
  dataOf,
  graft,
  present,
  rowsOf,
  segment,
  treeOf,
  tried,
} from "./small-trees.ts";
import { agreeEdit, stateOf, subjects } from "./small-zippers.ts";
import * as oracle from "./zipper-oracle.ts";

// The edits, on the same zippers as `zipper-moves.test.ts`.

const added = treeOf(graft);

await test("replace puts a tree at the focus and changes nothing else", () => {
  for (const { focused, state } of subjects) {
    const replaced = replace(added)(focused);
    assert.deepEqual(stateOf(replaced), oracle.replace(state, graft));
    assert.equal(focusOf(replaced), added);
  }
});

await test("edit changes the value at the focus and nothing else", () => {
  const add = (value: number) => value + 100;
  for (const { focused, state } of subjects) {
    const rows = state.rows.map(([path, value]) => [
      path,
      path === state.at ? add(value) : value,
    ]);
    const edited = edit(add)(focused);
    assert.deepEqual(stateOf(edited), { ...state, rows });
    checkDerived(root(edited));
  }
});

await test("insert adds a last entry, or says that the name is taken", () => {
  for (const { focused, state } of subjects)
    for (const name of tried) {
      const edited = insert(segment(name), added)(focused);
      agreeEdit(edited, oracle.insert(state, name, graft), nameTaken());
    }
});

await test("remove takes the focus out, except at the top", () => {
  for (const { focused, state } of subjects)
    agreeEdit(remove(focused), oracle.remove(state), noParent());
});

await test("rename gives a free name, and accepts the name it has", () => {
  for (const { focused, state } of subjects)
    for (const name of tried) {
      const refusal = state.at === "" ? noParent() : nameTaken();
      const edited = rename(segment(name))(focused);
      agreeEdit(edited, oracle.rename(state, name), refusal);
    }
});

await test("edits in several places all reach the root", () => {
  const start = present(follow(names(posix, ["b", "new"]))(atTop(added)));
  const renamed = dataOf(rename(segment("x"))(edit(() => 1)(start)));
  const grown = dataOf(
    insert(segment("y"), treeOf([["", 2]]))(present(up(renamed))),
  );
  const other = present(down(segment("1"))(present(up(grown))));
  assert.deepEqual(rowsOf(root(dataOf(remove(other)))), [
    ["", 70],
    ["/b", 72],
    ["/b/x", 1],
    ["/b/y", 2],
  ]);
  assert.deepEqual(rowsOf(added), graft);
});

await test("an edit shares the trees beside the way to the top", () => {
  const start = present(down(segment("b"))(atTop(added)));
  const edited = atTop(root(edit(() => 1)(start)));
  const besides = (zipper: typeof edited) =>
    focusOf(present(down(segment("1"))(zipper)));
  assert.notEqual(focusOf(edited), added);
  assert.equal(besides(edited), besides(atTop(added)));
});

await test("the index of names and the size are right after an edit", () => {
  for (const { focused } of subjects) checkDerived(root(focused));
});
