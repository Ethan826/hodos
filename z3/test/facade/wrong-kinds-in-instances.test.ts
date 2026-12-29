import assert from "node:assert/strict";
import { test } from "node:test";
import * as forEffect from "../../src/facade/effect/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/index.ts";
import { posix, win32 } from "../../src/facade/index.ts";
import { callWith, errorWith, samples, strangers } from "./wrong-kinds.ts";

// The equality, the monoid and the reducers of the adapters join and compare
// paths as `append` and `equals` do, so they refuse the same values.

const expected = { target: "posix", anchor: "rel", endpoint: "dir" };
const right = posix.directoryFrom(["a"]);
const second = posix.directoryFrom(["b"]);
const isRight = ({ kind }: (typeof samples)[number]) =>
  JSON.stringify(kind) === JSON.stringify(expected);
const rows = [
  ...strangers.map(value => ({ value, cause: { code: "NotAPath" } })),
  ...samples
    .filter(sample => !isRight(sample))
    .map(({ path }) => ({
      value: path,
      cause: { code: "NotAPath", ...{ expected } },
    })),
];

await test("the monoid and the reducer join relative directories only", () => {
  const { concat } = forFpTs.posix.MonoidDirectory;
  const { combine, combineAll } = forEffect.posix.ReducerAppend;
  for (const { value, cause } of rows) {
    for (const join of [concat, combine]) {
      assert.throws(callWith(join, value, right), errorWith(cause));
      assert.throws(callWith(join, right, value), errorWith(cause));
    }
    assert.throws(callWith(combineAll, [right, value]), errorWith(cause));
  }
});

await test("the equality of a target refuses other values", () => {
  const { equals } = forFpTs.posix.EqPath;
  const refusal = errorWith({ code: "NotAPath" });
  for (const value of strangers)
    assert.throws(callWith(equals, value, right), refusal);
  const other = { code: "NotAPath", ...{ expected: { target: "posix" } } };
  assert.throws(callWith(equals, right, win32.empty), errorWith(other));
});

/** A collection that is no array, as a program of its own can have one. */
const ownCollection = {
  *[Symbol.iterator]() {
    yield right;
    yield second;
  },
};

const reducers = Object.entries({
  posix: forEffect.posix,
  win32: forEffect.win32,
  url: forEffect.url,
  posixPaths: forEffect.posixPaths,
  win32Paths: forEffect.win32Paths,
});
const holed = new Array<unknown>(3);
const notLists: ReadonlyArray<unknown> = [
  undefined,
  null,
  "",
  "a/b",
  new String(""),
  new String("a"),
  0,
  true,
  {},
  posix.root,
  { [Symbol.iterator]: "a" },
  () => [],
  holed,
];

for (const [name, { ReducerAppend }] of reducers) {
  await test(name + " combines nothing but a list or another iterable", () => {
    const { combineAll } = ReducerAppend;
    for (const value of notLists) {
      const refusal = errorWith({ code: "NotAList" });
      assert.throws(callWith(combineAll, value), refusal);
    }
    const { initialValue } = ReducerAppend;
    for (const none of [[], new Set(), new Map(), [].values()]) {
      assert.deepEqual(callWith(combineAll, none)(), initialValue);
    }
  });
}

await test("combineAll reads any iterable once and in order", () => {
  const { combine, combineAll } = forEffect.posix.ReducerAppend;
  const both = combine(right, second);
  assert.equal(posix.render(both), "a/b/");
  const collections = [
    [right, second],
    [right, second].values(),
    new Map([
      ["a", right],
      ["b", second],
    ]).values(),
    ownCollection,
    ownCollection[Symbol.iterator](),
  ];
  for (const collection of collections) {
    assert.deepEqual(combineAll(collection), both);
  }
  assert.deepEqual(combineAll(new Set([right])), right);
});
