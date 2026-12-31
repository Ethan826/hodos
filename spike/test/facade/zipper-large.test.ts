import assert from "node:assert/strict";
import { test } from "node:test";
import { Effect, Layer, ManagedRuntime } from "effect";
import * as E from "fp-ts/lib/Either.js";
import * as T from "fp-ts/lib/Task.js";
import { okAsync } from "neverthrow";
import * as forEffect from "../../src/facade/effect/zipper/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/zipper/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/zipper/index.ts";
import { posix } from "../../src/facade/index.ts";
import type {
  NamedTree,
  SafeResult,
  Segment,
  Tree,
  Zipper,
} from "../../src/facade/zipper/index.ts";
import {
  children,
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
  safeTraverse,
  safeUp,
  segments,
  tree,
  zipper,
} from "../../src/facade/zipper/index.ts";
import { assertSameItems } from "../domain/long-lists.ts";
import { dataOf } from "./zipper-subjects.ts";

// A tree so deep, or a folder so wide, that a function that calls itself for
// each level, or passes each entry as an argument, fills the stack.

const runtime = ManagedRuntime.make(Layer.empty);
const size = 100_000;
const name = posix.segment("a");
const numbers = Array.from({ length: size }, (_, index) => index);

/** The top has the value `size`, and the entry at the bottom has 0. */
const deep = numbers.reduce<Tree<Segment<"posix">, number>>(
  (below, level) => tree("posix", level + 1, [[name, below]]),
  tree("posix", 0),
);
const toBottom = posix.directory(numbers.map(() => name));
const bottomOf = <A>(whole: Tree<Segment<"posix">, A>) =>
  dataOf(safeFollow(zipper(whole), toBottom));

const fileName = (index: number) => posix.segment(`file ${String(index)}`);
// Node takes 120,000 arguments in one call, so a smaller folder would not
// show a function that passes each entry as an argument.
const width = 200_000;
const entries = Array.from({ length: width }, (_, index) => index);
const wide = tree(
  "posix",
  -1,
  entries.map((index): NamedTree<Segment<"posix">, number> => [
    fileName(index),
    tree("posix", index),
  ]),
);
const valuesBelow = <A>(focused: Zipper<Segment<"posix">, A>) =>
  children(focused).map(extract);

await test("a zipper goes down and up 100,000 levels", () => {
  const bottom = bottomOf(deep);
  assert.equal(extract(bottom), 0);
  assert.equal(segments(bottom).length, size);
  let current = bottom;
  for (const level of numbers) {
    current = dataOf(safeUp(current));
    assert.equal(extract(current), level + 1);
  }
  assert.equal(root(current), deep);
});

await test("an edit 100,000 levels down reaches the root", () => {
  const edited = replace(bottomOf(deep), tree("posix", 7));
  assert.equal(extract(bottomOf(root(edited))), 7);
  const renamed = dataOf(safeRename(edited, posix.segment("b")));
  assert.equal(safeFollow(zipper(root(renamed)), toBottom).success, false);
  const removed = dataOf(safeRemove(edited));
  assert.equal(segments(removed).length, size - 1);
  assert.equal(children(removed).length, 0);
});

await test("extend and map go through 100,000 levels", () => {
  const bottom = bottomOf(deep);
  const doubled = extend(bottom, here => extract(here) * 2);
  assert.equal(segments(doubled).length, size);
  assert.equal(extract(doubled), 0);
  assert.equal(extract(dataOf(safeUp(doubled))), 2);
  assert.equal(extract(zipper(root(doubled))), size * 2);
  assert.equal(extract(map(zipper(deep), String)), String(size));
});

await test("a folder with 200,000 entries works", () => {
  const top = zipper(wide);
  const last = dataOf(safeDown(top, fileName(width - 1)));
  assert.equal(extract(last), width - 1);
  const edited = dataOf(safeUp(replace(last, tree("posix", 7))));
  assert.equal(valuesBelow(edited).at(-1), 7);
  assert.equal(valuesBelow(dataOf(safeRemove(last))).length, width - 1);
  const added = dataOf(safeInsert(top, name, tree("posix", 8)));
  assert.equal(valuesBelow(added).at(-1), 8);
  const next = extend(last, here => extract(here) + 1);
  assert.equal(extract(next), width);
  const expected = entries.map(index => index + 1);
  assertSameItems(valuesBelow(dataOf(safeUp(next))), expected);
});

/** The values from the top down, for one long chain or one wide folder. */
const everyValue = (top: Zipper<Segment<"posix">, number>) => {
  const values: Array<number> = [];
  let level = [top];
  while (level.length > 0) {
    for (const each of level) values.push(extract(each));
    level = level.flatMap(each => children(each));
  }
  return values;
};

await test("traverse goes through many levels and entries", async () => {
  const add = (value: number) => value + 1;
  const succeed = (value: number): SafeResult<number, never> => ({
    success: true,
    data: add(value),
  });
  const inEffect = (value: number) => Effect.succeed(add(value));
  const inTask = (value: number) => T.of(add(value));
  const inEither = (value: number) => E.right<never, number>(add(value));
  const waiting = (value: number) => okAsync(add(value));
  for (const whole of [deep, wide]) {
    const top = zipper(whole);
    const either = forFpTs.traverse(E.Applicative)(inEither)(top);
    assert.ok(E.isRight(either));
    const later = await forNeverthrow.traverseAsync(top, waiting);
    assert.ok(later.isOk());
    const all = [
      dataOf(safeTraverse(top, succeed)),
      runtime.runSync(forEffect.traverse(top, inEffect)),
      await forFpTs.traverse(T.ApplicativeSeq)(inTask)(top)(),
      either.right,
      later.value,
    ];
    const expected = everyValue(top).map(add);
    for (const done of all) assertSameItems(everyValue(done), expected);
  }
});
