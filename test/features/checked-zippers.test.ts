import assert from "node:assert/strict";
import { test } from "node:test";
import {
  missingEntry,
  nameTaken,
  noParent,
} from "../../src/domain/invalid-zipper.ts";
import { notAName } from "../../src/domain/name-kind.ts";
import * as posix from "../../src/domain/posix.ts";
import { fail } from "../../src/domain/result.ts";
import * as win32Names from "../../src/domain/win32-names.ts";
import * as win32 from "../../src/domain/win32.ts";
import { atTop, focusOf } from "../../src/domain/zipper.ts";
import { routeTreeOf, treeOf } from "../../src/features/checked-trees.ts";
import * as checked from "../../src/features/checked-zippers.ts";
import { names } from "../domain/fixtures.ts";
import {
  dataOf,
  graft,
  segment,
  treeOf as treeFrom,
  treeWith,
  tried,
} from "../domain/small-trees.ts";
import { agreeEdit, plainSubjects, stateOf } from "../domain/small-zippers.ts";
import * as oracle from "../domain/zipper-oracle.ts";
import { untyped } from "../domain/untyped.ts";

const added = treeFrom(graft);
const start = atTop(added);
const name = segment("b");
const change = (value: number) => value + 100;
const wayOf = (texts: ReadonlyArray<string>) =>
  posix.directory(names(posix, texts));

await test("each checked function gives what the oracle gives", () => {
  for (const { focused, state } of plainSubjects) {
    agreeEdit(checked.goUp(focused), oracle.up(state), noParent());
    agreeEdit(checked.removeFocus(focused), oracle.remove(state), noParent());
    const replaced = checked.replaceFocus(focused, added);
    agreeEdit(replaced, oracle.replace(state, graft), undefined);
    const rows = state.rows.map(([path, value]) => [
      path,
      path === state.at ? change(value) : value,
    ]);
    const edited = dataOf(checked.editFocus(focused, change));
    assert.deepEqual(stateOf(edited), { ...state, rows });
    for (const text of tried) {
      const own = segment(text);
      const below = oracle.down(state, text);
      agreeEdit(checked.goDown(focused, own), below, missingEntry());
      agreeEdit(checked.goAlong(focused, wayOf([text])), below, missingEntry());
      const inserted = checked.insertEntry(focused, own, added);
      agreeEdit(inserted, oracle.insert(state, text, graft), nameTaken());
      const refusal = state.at === "" ? noParent() : nameTaken();
      const renamed = checked.renameFocus(focused, own);
      agreeEdit(renamed, oracle.rename(state, text), refusal);
    }
  }
});

await test("a path of many names, or of none, is followed", () => {
  const found = dataOf(checked.goAlong(start, wayOf(["b", "new"])));
  assert.equal(stateOf(found).at, "/b/new");
  assert.equal(stateOf(dataOf(checked.goAlong(start, posix.empty))).at, "");
  const file = posix.file(name);
  assert.equal(stateOf(dataOf(checked.goAlong(start, file))).at, "/b");
});

await test("a value that is no zipper is refused before the others", () => {
  const functions: ReadonlyArray<object> = [
    checked.goDown,
    checked.goUp,
    checked.goAlong,
    checked.replaceFocus,
    checked.editFocus,
    checked.insertEntry,
    checked.removeFocus,
    checked.renameFocus,
  ];
  for (const call of functions)
    for (const other of [undefined, null, 1, {}, added])
      assert.deepEqual(
        untyped(call, other, null, null),
        fail({ _tag: "NotAZipper" }),
      );
});

await test("a name, tree, or path of another kind is refused", () => {
  const otherName = dataOf(win32Names.segment("b"));
  for (const other of ["b", null, undefined, otherName, added]) {
    assert.deepEqual(checked.goDown(start, other), fail(notAName()));
    assert.deepEqual(checked.renameFocus(start, other), fail(notAName()));
    // The name is read before the tree.
    assert.deepEqual(
      untyped(checked.insertEntry, start, other, null),
      fail(notAName()),
    );
  }
  const otherTree = dataOf(treeOf("win32", 1, []));
  for (const other of [otherTree, null, undefined, start]) {
    const refused = fail({ _tag: "NotATree" });
    assert.deepEqual(untyped(checked.replaceFocus, start, other), refused);
    assert.deepEqual(untyped(checked.insertEntry, start, name, other), refused);
  }
  const expected = { target: "posix", anchor: "rel" };
  for (const other of [win32.empty, posix.root])
    assert.deepEqual(
      untyped(checked.goAlong, start, other),
      fail({ _tag: "NotAPath", expected }),
    );
  for (const other of ["b", null, structuredClone({ ...posix.empty })])
    assert.deepEqual(
      untyped(checked.goAlong, start, other),
      fail({ _tag: "NotAPath" }),
    );
});

await test("a change that is no function is refused", () => {
  for (const other of [undefined, null, 1, {}])
    assert.deepEqual(
      untyped(checked.editFocus, start, other),
      fail({ _tag: "NotAFunction" }),
    );
});

await test("a tree of routes takes no path", () => {
  const routes = atTop(dataOf(routeTreeOf(0, [])));
  assert.deepEqual(
    untyped(checked.goAlong, routes, posix.empty),
    fail({ _tag: "NotAPath" }),
  );
});

await test("the tree that is put in is the very one", () => {
  const leaf = treeWith(5, []);
  assert.equal(focusOf(dataOf(checked.replaceFocus(start, leaf))), leaf);
  const inside = dataOf(checked.insertEntry(start, segment("x"), leaf));
  const found = dataOf(checked.goDown(inside, segment("x")));
  assert.equal(focusOf(found), leaf);
});
