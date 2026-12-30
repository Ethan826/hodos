import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import type { Target } from "../../src/facade/index.ts";
import {
  posix,
  posixPaths,
  textOf,
  url,
  win32,
} from "../../src/facade/index.ts";
import { integer, param, pattern } from "../../src/facade/routes/index.ts";
import type { Segment, Zipper } from "../../src/facade/zipper/index.ts";
import {
  children,
  extend,
  extract,
  map,
  replace,
  root,
  routeTree,
  safeDown,
  safeFollow,
  safeRouteTo,
  segments,
  tree,
  zipper,
} from "../../src/facade/zipper/index.ts";
import * as oracle from "../domain/zipper-oracle.ts";
import type { State } from "../domain/zipper-oracle.ts";
import { state } from "./zipper-arbitraries.ts";
import type { Posix } from "./zipper-subjects.ts";
import {
  dataOf,
  plainSubjects,
  rowsOf,
  size,
  stateOf,
  subjects,
  zipperOf,
} from "./zipper-subjects.ts";

// `extend` and `map`, on the zippers of `zipper-search.test.ts` and on one
// project.

const all = subjects(size);
const plain = plainSubjects(size);

/** Records both the whole tree and the path to the focus. */
const tellState = (state: State<unknown>) => JSON.stringify(state);
const tellAll = (focused: Posix<unknown>) => tellState(stateOf(focused));
const tellAfterExtending = (here: Posix<unknown>) =>
  tellAll(extend(here, tellAll));
const valueText = (value: number) => `value ${String(value)}`;
const textAt = (here: Posix) => valueText(extract(here));

await test("extend gives each entry what is seen from there", () => {
  for (const { focused, state } of all) {
    const expected = oracle.extend(state, tellState);
    assert.deepEqual(stateOf(extend(focused, tellAll)), expected);
  }
});

await test("extend and extract are a comonad, and map is an extend", () => {
  for (const { focused, state } of plain) {
    assert.deepEqual(stateOf(extend(focused, extract)), state);
    const told = extend(focused, tellAll);
    assert.equal(extract(told), tellAll(focused));
    assert.deepEqual(
      stateOf(extend(told, tellAll)),
      stateOf(extend(focused, tellAfterExtending)),
    );
    const mapped = stateOf(map(focused, valueText));
    assert.deepEqual(mapped, stateOf(extend(focused, textAt)));
    const rows = state.rows.map(([path, value]) => [path, valueText(value)]);
    assert.deepEqual(mapped, { ...state, rows });
  }
});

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

await test("extend works out the size of each folder", () => {
  const total = (focused: Posix): number => {
    const pending = [focused];
    let sum = 0;
    for (const entry of pending) {
      sum += extract(entry);
      for (const child of children(entry)) pending.push(child);
    }
    return sum;
  };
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
  const recordPath = (focused: Posix) => seen.push(pathOf(focused));
  extend(at("src"), recordPath);
  assert.deepEqual(
    seen.sort(),
    rowsOf(project)
      .map(([path]) => path.slice(1))
      .sort(),
  );
});

await test("map changes each value and keeps the focus", () => {
  const texts = map(at("src/index.ts"), String);
  assert.equal(extract(texts), "80");
  assert.equal(pathOf(texts), "src/index.ts");
});

await test("extend keeps a value that is undefined, null, or a list", () => {
  const odd = tree<"posix", unknown>("posix", undefined, [
    [segment("a"), tree("posix", null)],
    [segment("b"), tree("posix", [[1]])],
  ]);
  const same = extend(zipper(odd), extract);
  assert.deepEqual(rowsOf(root(same)), rowsOf(odd));
});

await test("extend keeps undefined when the old value was another", () => {
  const nothing = extend(zipper(project), () => undefined);
  const expected = rowsOf(project).map(([path]) => [path, undefined]);
  assert.deepEqual(rowsOf(root(nothing)), expected);
});

/** Checks the original name and tree kind after either value change. */
const keepsNameKind = <T extends Target>(target: T, name: Segment<T>) => {
  const top = zipper(tree(target, 0, [[name, tree(target, 1)]]));
  const other = tree(target, "other");
  return () => {
    for (const texts of [map(top, String), extend(top, () => "1")]) {
      assert.equal(extract(dataOf(safeDown(texts, name))), "1");
      // `replace` refuses a tree whose names are of another kind.
      assert.equal(extract(replace(texts, other)), "other");
    }
  };
};

for (const [target, check] of Object.entries({
  posix: keepsNameKind("posix", posix.segment("a")),
  win32: keepsNameKind("win32", win32.segment("a")),
  url: keepsNameKind("url", url.segment("a")),
  native: keepsNameKind("native", posixPaths.segment("a")),
}))
  await test("extend and map keep the kind of the names: " + target, check);

await test("extend and map keep the way in a tree of routes", () => {
  const userId = param("userId", integer);
  const site = zipper(
    routeTree(0, [["users", routeTree(1, [[userId, routeTree(2)]])]]),
  );
  const one = dataOf(safeDown(dataOf(safeDown(site, "users")), userId));
  for (const texts of [map(one, String), extend(one, () => "2")]) {
    assert.equal(extract(texts), "2");
    assert.equal(pattern(dataOf(safeRouteTo(texts))), "/users/:userId");
  }
});

await test("extend agrees with the oracle and the laws", async () => {
  const length = (here: Posix<unknown>) => tellAll(here).length;
  const lengthAfterExtending = (here: Posix) => length(extend(here, tellAll));
  const compare = (start: State) => {
    const focused = zipperOf(start);
    const told = extend(focused, tellAll);
    const expected = oracle.extend(start, tellState);
    assert.deepEqual(stateOf(told), expected);
    assert.deepEqual(stateOf(extend(focused, extract)), start);
    assert.equal(extract(told), tellAll(focused));
    assert.deepEqual(
      stateOf(extend(told, length)),
      stateOf(extend(focused, lengthAfterExtending)),
    );
  };
  await fc.assert(fc.property(state, compare), { numRuns: 50 });
});
