import assert from "node:assert/strict";
import { test } from "node:test";
import { pipe } from "effect";
import { posix } from "../../src/facade/index.ts";
import {
  edit,
  focus,
  replace,
  root,
  safeDown,
  safeInsert,
  safeRemove,
  safeRename,
  safeTree,
  zipper,
} from "../../src/facade/zipper/index.ts";
import * as oracle from "../domain/zipper-oracle.ts";
import type { Posix } from "./zipper-subjects.ts";
import {
  absent,
  agree,
  alphabet,
  dataOf,
  graft,
  size,
  stateOf,
  subjects,
  treeOf,
} from "./zipper-subjects.ts";

// The edits, on the same zippers as `zipper-search.test.ts`.

const names = [...alphabet, "new", absent];
const segment = posix.segment;
const all = subjects(size);

await test("replace and focus are a lens", () => {
  const first = treeOf(graft);
  const second = treeOf([["", 80]]);
  for (const { focused, state } of all) {
    assert.deepEqual(stateOf(replace(focused, focus(focused))), state);
    assert.equal(focus(replace(focused, first)), first);
    assert.deepEqual(
      stateOf(replace(replace(focused, first), second)),
      stateOf(replace(focused, second)),
    );
  }
});

await test("replace changes nothing beside the focus", () => {
  const isIn = (path: string, folder: string) =>
    path === folder || path.startsWith(folder + "/");
  for (const { focused, state } of all) {
    const after = stateOf(replace(focused, treeOf(graft)));
    assert.deepEqual(oracle.rowsAt(after, state.at), graft);
    for (const [path, value] of state.rows) {
      if (isIn(path, state.at)) continue;
      const kept = after.rows.find(([each]) => each === path);
      assert.deepEqual(kept, [path, value]);
      const read = isIn(state.at, path) ? oracle.namesBelow : oracle.rowsAt;
      assert.deepEqual(read(after, path), read(state, path));
    }
  }
});

/** Whether no two entries of a tree have the same full path. */
const isWellFormed = (focused: Posix) => {
  const paths = stateOf(focused).rows.map(([path]) => path);
  return new Set(paths).size === paths.length;
};

await test("every edit does what the oracle does, or is refused", () => {
  const added = treeOf(graft);
  for (const { focused, state } of all) {
    const replaced = replace(focused, added);
    assert.deepEqual(stateOf(replaced), oracle.replace(state, graft));
    assert.ok(isWellFormed(replaced));
    const removed = safeRemove(focused);
    agree(removed, oracle.remove(state), "NoParent");
    if (removed.success) assert.ok(isWellFormed(removed.data));
    for (const name of names) {
      const inserted = safeInsert(focused, segment(name), added);
      agree(inserted, oracle.insert(state, name, graft), "NameTaken");
      const renamed = safeRename(focused, segment(name));
      const code = state.at === "" ? "NoParent" : "NameTaken";
      agree(renamed, oracle.rename(state, name), code);
      for (const result of [inserted, renamed])
        if (result.success) assert.ok(isWellFormed(result.data));
    }
  }
});

await test("a tree in which a name comes twice cannot be made", () => {
  const leaf = treeOf([["", 0]]);
  for (const first of alphabet)
    for (const second of alphabet)
      for (const third of alphabet) {
        const list = [first, second, third];
        const pairs = list.map(name => [segment(name), leaf] as const);
        const result = safeTree("posix", 0, pairs);
        const position = list.findIndex(
          (name, index) => list.lastIndexOf(name) !== index,
        );
        if (position < 0) assert.ok(result.success);
        else
          assert.deepEqual(result, {
            success: false,
            error: { code: "RepeatedName", position },
          });
      }
});

await test("an entry that is put in and taken out leaves nothing", () => {
  for (const { focused, state } of all)
    for (const name of names) {
      const inserted = safeInsert(focused, segment(name), treeOf(graft));
      if (!inserted.success) continue;
      const entered = dataOf(safeDown(inserted.data, segment(name)));
      agree(safeRemove(entered), state, "NoParent");
    }
});

await test("root gives a tree that a new zipper reads in the same way", () => {
  for (const { state, focused } of all)
    assert.deepEqual(stateOf(zipper(root(focused))), { ...state, at: "" });
});

await test("edit changes the value at the focus and nothing else", () => {
  const add = (value: number) => value + 100;
  const double = (value: number) => value * 2;
  for (const { focused, state } of all) {
    const expected = {
      ...state,
      rows: state.rows.map(([path, value]) => [
        path,
        path === state.at ? add(value) : value,
      ]),
    };
    assert.deepEqual(stateOf(edit(focused, add)), expected);
    assert.deepEqual(stateOf(pipe(focused, edit(add))), expected);
    assert.deepEqual(stateOf(edit(focused, value => value)), state);
    assert.deepEqual(
      stateOf(edit(edit(focused, add), double)),
      stateOf(edit(focused, value => double(add(value)))),
    );
  }
});
