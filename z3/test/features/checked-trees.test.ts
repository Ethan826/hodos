import assert from "node:assert/strict";
import { test } from "node:test";
import { repeatedName } from "../../src/domain/invalid-zipper.ts";
import { notAList } from "../../src/domain/list.ts";
import { fail } from "../../src/domain/result.ts";
import { textOf } from "../../src/domain/segment.ts";
import type { Target } from "../../src/domain/target.ts";
import { entriesOf, entryOf, kindOf } from "../../src/domain/tree.ts";
import * as win32 from "../../src/domain/win32-names.ts";
import { focusOf } from "../../src/domain/zipper.ts";
import {
  routeTreeOf,
  treeOf,
  zipperOf,
} from "../../src/features/checked-trees.ts";
import { dataOf, segment, treeWith } from "../domain/small-trees.ts";
import { untyped } from "../domain/untyped.ts";

const leaf = treeWith(1, []);
const good: readonly [ReturnType<typeof segment>, typeof leaf] = [
  segment("a"),
  leaf,
];
const make = (children: unknown) => untyped(treeOf, "posix", 0, children);

await test("a tree has the names and trees of its list, in order", () => {
  const made = dataOf(treeOf("posix", 0, [[segment("b"), leaf], good]));
  assert.deepEqual(entriesOf(made), [
    entryOf(segment("b"), leaf),
    entryOf(segment("a"), leaf),
  ]);
});

await test("each target makes a tree with names of its own", () => {
  const targets: ReadonlyArray<Target> = ["posix", "win32", "url", "native"];
  for (const target of targets)
    assert.equal(kindOf(dataOf(treeOf(target, 0, []))).word, target);
});

await test("a word that is no target is refused before the list", () => {
  for (const word of ["Posix", "", "route", "constructor", 1, null, undefined])
    assert.deepEqual(
      untyped(treeOf, word, 0, null),
      fail({ _tag: "NotATarget" }),
    );
});

await test("children that are no list, or have a hole, are refused", () => {
  const holed = [good, good];
  Reflect.deleteProperty(holed, 0);
  for (const children of [undefined, null, 1, "ab", { length: 0 }, holed])
    assert.deepEqual(make(children), fail(notAList()));
});

await test("the first item that is no name with a tree is reported", () => {
  const other = dataOf(win32.segment("a"));
  const wrong: ReadonlyArray<unknown> = [
    ["a", leaf],
    [other, leaf],
    [segment("a"), 1],
    [segment("a"), dataOf(treeOf("win32", 0, []))],
    [segment("a")],
    [segment("a"), leaf, 1],
    [],
    null,
    { 0: segment("a"), 1: leaf, length: 2 },
  ];
  for (const item of wrong)
    assert.deepEqual(
      make([good, item, item]),
      fail({ _tag: "NotAnEntry", position: 1 }),
    );
});

await test("a named key of a list or of a pair is refused", () => {
  const list = Object.assign([good], { note: "x" });
  assert.deepEqual(make(list), fail(notAList()));
  const pair = Object.assign([segment("b"), leaf], { note: "x" });
  assert.deepEqual(
    make([good, pair]),
    fail({ _tag: "NotAnEntry", position: 1 }),
  );
});

await test("a wrong item is reported before a name that comes again", () => {
  assert.deepEqual(make([good, good]), fail(repeatedName(0)));
  assert.deepEqual(
    make([good, good, null]),
    fail({ _tag: "NotAnEntry", position: 2 }),
  );
});

await test("a pair is read by index, so its iterator has no effect", () => {
  const pair = [segment("a"), leaf];
  Reflect.set(pair, Symbol.iterator, () => [][Symbol.iterator]());
  const made = dataOf(treeOf("posix", 0, [good]));
  assert.deepEqual(make([pair]), { _tag: "Success", success: made });
});

await test("the list is read by index, so its iterator has no effect", () => {
  const list = [good];
  Reflect.set(list, Symbol.iterator, () => [][Symbol.iterator]());
  const made = dataOf(treeOf("posix", 0, [good]));
  assert.deepEqual(make(list), { _tag: "Success", success: made });
});

await test("entry order follows indices when own keys are reversed", () => {
  const reversedKeys = (list: ReadonlyArray<typeof good>) =>
    Reflect.ownKeys(list).reverse();
  const second: typeof good = [segment("b"), leaf];
  const children = new Proxy([good, second], {
    ownKeys: reversedKeys,
  });
  const made = dataOf(treeOf("posix", 0, children));
  const entryName = ({ name }: { readonly name: ReturnType<typeof segment> }) =>
    textOf(name);
  assert.deepEqual(entriesOf(made).map(entryName), ["a", "b"]);
});

await test("a list that changes later does not change the tree", () => {
  const pair: typeof good = [segment("a"), leaf];
  const list = [pair];
  const made = dataOf(treeOf("posix", 0, list));
  assert.equal(Object.isFrozen(list), false);
  assert.equal(Object.isFrozen(pair), false);
  list.length = 0;
  assert.equal(entriesOf(made).length, 1);
});

await test("a zipper starts at the top of a tree of any kind", () => {
  assert.equal(focusOf(dataOf(zipperOf(leaf))), leaf);
  const routes = dataOf(routeTreeOf(0, []));
  assert.equal(focusOf(dataOf(zipperOf(routes))), routes);
  for (const other of [
    undefined,
    null,
    1,
    {},
    [],
    structuredClone({ ...leaf }),
  ])
    assert.deepEqual(untyped(zipperOf, other), fail({ _tag: "NotATree" }));
});

await test("names keep their text", () => {
  const made = dataOf(treeOf("posix", 0, [[segment("__proto__"), leaf]]));
  assert.deepEqual(
    entriesOf(made).map(({ name }) => textOf(name)),
    ["__proto__"],
  );
});

await test("structuredClone loses a property behind a symbol", () => {
  const key = Symbol("key");
  const copy: object = structuredClone({ [key]: 1, a: 2 });
  assert.equal(key in copy, false);
  assert.deepEqual(copy, { a: 2 });
});
