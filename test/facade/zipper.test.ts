import assert from "node:assert/strict";
import { test } from "node:test";
import { posix, textOf, win32 } from "../../src/facade/index.ts";
import type { Segment, Zipper } from "../../src/facade/zipper/index.ts";
import {
  children,
  edit,
  extend,
  extract,
  focus,
  map,
  replace,
  root,
  safeDown,
  safeFollow,
  safeInsert,
  safeRemove,
  safeRename,
  safeTree,
  safeUp,
  segments,
  tree,
  zipper,
} from "../../src/facade/zipper/index.ts";
import { untyped } from "../format/returns.ts";
import { dataOf, rowsOf, stateOf } from "./zipper-subjects.ts";

const segment = posix.segment;
const file = (size: number) => tree("posix", size);

/** A folder with the size of each file, and 0 for each folder. */
const project = tree("posix", 0, [
  [segment("README.md"), file(120)],
  [
    segment("src"),
    tree("posix", 0, [
      [segment("index.ts"), file(80)],
      [segment("lib"), tree("posix", 0, [[segment("a.ts"), file(5)]])],
    ]),
  ],
]);

const at = (text: string) =>
  dataOf(safeFollow(zipper(project), posix.parse("rel", "file", text)));

const pathOf = (focused: Zipper<Segment<"posix">, unknown>) =>
  segments(focused).map(textOf).join("/");

const failure = (code: string) => ({ success: false, error: { code } });

await test("a zipper goes down by name, reads a value, and goes up", () => {
  const src = dataOf(safeDown(zipper(project), segment("src")));
  const index = dataOf(safeDown(src, segment("index.ts")));
  assert.equal(extract(index), 80);
  assert.equal(pathOf(index), "src/index.ts");
  assert.equal(dataOf(safeUp(index)), src);
  assert.equal(root(index), project);
});

await test("a missing name and the top are failures, and never a throw", () => {
  const top = zipper(project);
  assert.deepEqual(safeDown(top, segment("lib")), failure("MissingEntry"));
  assert.deepEqual(safeDown(top, segment("SRC")), failure("MissingEntry"));
  assert.deepEqual(
    safeFollow(top, posix.parse("rel", "file", "src/x/a.ts")),
    failure("MissingEntry"),
  );
  assert.deepEqual(safeUp(top), failure("NoParent"));
  assert.deepEqual(safeRemove(top), failure("NoParent"));
  assert.deepEqual(safeRename(top, segment("x")), failure("NoParent"));
});

await test("a file and a directory path lead to the same entry", () => {
  const asFile = posix.parse("rel", "file", "src/lib");
  const asFolder = posix.parse("rel", "dir", "src/lib/");
  const top = zipper(project);
  assert.deepEqual(
    stateOf(dataOf(safeFollow(top, asFile))),
    stateOf(dataOf(safeFollow(top, asFolder))),
  );
});

await test("extend works out the size of each folder", () => {
  const total = (focused: Zipper<Segment<"posix">, number>): number =>
    children(focused)
      .map(total)
      .reduce((sum, size) => sum + size, extract(focused));
  const totals = extend(at("src/lib"), total);
  assert.equal(extract(totals), 5);
  assert.deepEqual(rowsOf(root(totals)), [
    ["", 205],
    ["/README.md", 120],
    ["/src", 85],
    ["/src/index.ts", 80],
    ["/src/lib", 5],
    ["/src/lib/a.ts", 5],
  ]);
});

await test("extend calls its function once for each entry", () => {
  const seen: Array<string> = [];
  extend(at("src"), focused => seen.push(pathOf(focused)));
  assert.deepEqual(
    seen.sort(),
    rowsOf(project)
      .map(([path]) => path.slice(1))
      .sort(),
  );
});

await test("an edit leaves the old zipper and tree as they were", () => {
  const before = rowsOf(project);
  const start = at("src/index.ts");
  const edited = replace(start, file(81));
  assert.equal(extract(start), 80);
  assert.equal(extract(edited), 81);
  assert.equal(extract(at("src/index.ts")), 80);
  assert.notEqual(root(edited), project);
  assert.deepEqual(rowsOf(project), before);
});

await test("an edit copies the folders above it and shares the rest", () => {
  const edited = zipper(root(replace(at("src/index.ts"), file(81))));
  const lib = posix.parse("rel", "file", "src/lib");
  assert.equal(focus(dataOf(safeFollow(edited, lib))), focus(at("src/lib")));
});

await test("edits in several places all reach the root", () => {
  const added = dataOf(safeInsert(at("src"), segment("b.ts"), file(1)));
  const renamed = dataOf(safeRename(added, segment("source")));
  const top = dataOf(safeUp(renamed));
  const readme = dataOf(safeDown(top, segment("README.md")));
  const removed = dataOf(safeRemove(readme));
  assert.deepEqual(rowsOf(root(removed)), [
    ["", 0],
    ["/source", 0],
    ["/source/index.ts", 80],
    ["/source/lib", 0],
    ["/source/lib/a.ts", 5],
    ["/source/b.ts", 1],
  ]);
});

await test("a name that is taken is refused, and its own name is not", () => {
  const src = at("src");
  const own = segment("src");
  const readme = segment("README.md");
  assert.deepEqual(safeRename(src, readme), failure("NameTaken"));
  assert.deepEqual(stateOf(dataOf(safeRename(src, own))), stateOf(src));
  const inside = safeInsert(src, segment("lib"), file(1));
  assert.deepEqual(inside, failure("NameTaken"));
  // A name is free again as soon as its entry has another.
  const once = dataOf(safeRename(src, segment("x")));
  assert.deepEqual(stateOf(dataOf(safeRename(once, own))), stateOf(src));
});

await test("a repeated name throws, and safeTree returns it", () => {
  const pairs = [
    [segment("b"), file(1)],
    [segment("a"), file(2)],
    [segment("a"), file(3)],
  ] as const;
  const error = { code: "RepeatedName", position: 1 };
  assert.deepEqual(safeTree("posix", 0, pairs), { success: false, error });
  assert.throws(() => tree("posix", 0, pairs), {
    name: "Error",
    message: "Hodos refused the input: RepeatedName",
    cause: error,
  });
});

await test("the first entry that is no name and tree is reported", () => {
  const good = [segment("a"), file(1)];
  const wrong: ReadonlyArray<unknown> = [
    ["a", file(1)],
    [segment("a"), 1],
    [segment("a")],
    [segment("a"), file(1), 1],
    [win32.segment("a"), file(1)],
    [segment("a"), tree("win32", 1)],
    null,
    { 0: segment("a"), 1: file(1), length: 2 },
  ];
  for (const pair of wrong)
    assert.deepEqual(untyped(safeTree, "posix", 0, [good, pair, pair]), {
      success: false,
      error: { code: "NotAnEntry", position: 1 },
    });
});

await test("a value of another target is refused", () => {
  const src = at("src");
  const name = win32.segment("lib");
  const path = win32.parse("rel", "file", "lib");
  assert.deepEqual(untyped(safeDown, src, name), failure("NotAName"));
  assert.deepEqual(untyped(safeFollow, src, path), {
    success: false,
    error: { code: "NotAPath", expected: { target: "posix", anchor: "rel" } },
  });
  const other = tree("win32", 1);
  assert.deepEqual(
    untyped(safeInsert, src, segment("x"), other),
    failure("NotATree"),
  );
});

await test("map changes each value and keeps the focus", () => {
  const texts = map(at("src/index.ts"), String);
  assert.equal(extract(texts), "80");
  assert.equal(pathOf(texts), "src/index.ts");
});

await test("a value may be undefined, null, or a list", () => {
  const odd = tree<"posix", unknown>("posix", undefined, [
    [segment("a"), tree("posix", null)],
    [segment("b"), tree("posix", [[1]])],
  ]);
  const same = extend(zipper(odd), extract);
  assert.deepEqual(rowsOf(root(same)), [
    ["", undefined],
    ["/a", null],
    ["/b", [[1]]],
  ]);
});

await test("a list that changes later does not change the tree", () => {
  const pairs = [[segment("a"), file(1)] as const];
  const made = tree("posix", 0, pairs);
  pairs.length = 0;
  assert.equal(children(zipper(made)).length, 1);
});

/** Every object that a value holds behind a symbol or a name. */
const objectsIn = (value: unknown): ReadonlyArray<object> => {
  if (typeof value !== "object" || value === null) return [];
  const inside = Reflect.ownKeys(value).map((key): unknown =>
    Reflect.get(value, key),
  );
  return [value, ...inside.flatMap(objectsIn)];
};

await test("nothing in a tree or a zipper can be changed", () => {
  const objects = objectsIn(at("src/index.ts"));
  assert.ok(objects.length > 30);
  const open = objects.filter(object => !Object.isFrozen(object));
  assert.deepEqual(open, []);
});

await test("edit does not go through the entries of the folder", context => {
  const size = 1000;
  const numbers = Array.from({ length: size }, (_, index) => index);
  const pairs = numbers.map(
    index => [segment(String(index)), file(index)] as const,
  );
  const folder = zipper(tree("posix", 0, pairs));
  const { reduce } = Array.prototype;
  const visited: Array<number> = [];
  const recording = function (
    this: ReadonlyArray<unknown>,
    ...input: ReadonlyArray<unknown>
  ): unknown {
    visited.push(this.length);
    return Reflect.apply(reduce, this, input);
  };
  context.after(() => Reflect.set(Array.prototype, "reduce", reduce));
  Reflect.set(Array.prototype, "reduce", recording);
  edit(folder, value => value + 1);
  assert.equal(visited.filter(length => length === size).length, 0);
  // The control: an edit of the entries counts them.
  safeInsert(folder, segment("new"), file(1));
  assert.ok(visited.includes(size + 1));
});

await test("after an edit, zippers are the same to every function", () => {
  const edited = edit(at("src/index.ts"), () => 7);
  const src = dataOf(safeUp(edited));
  const back = dataOf(safeDown(src, segment("index.ts")));
  assert.deepEqual(stateOf(back), stateOf(edited));
  assert.deepEqual(stateOf(dataOf(safeUp(back))), stateOf(src));
  assert.notDeepEqual(back, edited);
  const start = dataOf(safeDown(src, segment("lib")));
  assert.equal(dataOf(safeUp(start)), src);
  const same = dataOf(safeUp(edit(start, value => value)));
  assert.notEqual(same, src);
  assert.deepEqual(stateOf(same), stateOf(src));
});
