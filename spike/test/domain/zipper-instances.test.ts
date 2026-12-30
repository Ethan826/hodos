import assert from "node:assert/strict";
import { test } from "node:test";
import { flatMap, none, some } from "../../src/domain/option.ts";
import type { Option } from "../../src/domain/option.ts";
import type { OptionLambda } from "../../src/domain/option-instances.ts";
import { optionMonad } from "../../src/domain/option-instances.ts";
import * as posix from "../../src/domain/posix.ts";
import type { Result } from "../../src/domain/result.ts";
import { fail, succeed } from "../../src/domain/result.ts";
import type { ResultLambda } from "../../src/domain/result-instances.ts";
import { resultMonad } from "../../src/domain/result-instances.ts";
import type { Segment } from "../../src/domain/segment.ts";
import { textOf } from "../../src/domain/segment.ts";
import type { Tree } from "../../src/domain/tree.ts";
import { segmentKinds } from "../../src/domain/tree-name.ts";
import { makeTree } from "../../src/domain/tree.ts";
import { composeK } from "../../src/domain/type-classes.ts";
import type { Zipper } from "../../src/domain/zipper.ts";
import {
  atTop,
  children,
  down,
  extract,
  follow,
  root,
  segments,
} from "../../src/domain/zipper.ts";
import type {
  TreeLambda,
  ZipperLambda,
} from "../../src/domain/zipper-instances.ts";
import {
  treeTraversable,
  zipperComonad,
  zipperTraversable,
} from "../../src/domain/zipper-instances.ts";
import { valuesOf } from "../../src/domain/zipper-rebuild.ts";
import { checkComonad, checkComposeK } from "./comonad-laws.ts";
import { name } from "./fixtures.ts";
import { assertSameItems } from "./long-lists.ts";
import { traverseList } from "../../src/domain/traverse-list.ts";
import {
  checkTraversable,
  identityApplicative,
  loggedApplicative,
} from "./traversable-laws.ts";

type Posix = Zipper<Segment<"posix">, number>;
type Below = Readonly<Record<string, Tree<Segment<"posix">, number>>>;

const treeOf = (value: number, below: Below = {}) => {
  const entryOf = ([text, tree]: readonly [
    string,
    Tree<Segment<"posix">, number>,
  ]) => ({
    name: name(posix, text),
    tree,
  });
  const entries = Object.entries(below).map(entryOf);
  const result = makeTree({ kind: segmentKinds.posix, value, entries });
  assert.ok("success" in result);
  return result.success;
};

type Places<A> = ReadonlyArray<Zipper<Segment<"posix">, A>>;

const everyPlace = <A>(zipper: Zipper<Segment<"posix">, A>): Places<A> => [
  zipper,
  ...children(zipper).flatMap(everyPlace),
];

const top: Posix = atTop(
  treeOf(1, { b: treeOf(2, { a: treeOf(3), c: treeOf(2) }), a: treeOf(4) }),
);

const pathOf = (zipper: Zipper<Segment<"posix">, unknown>) =>
  segments(zipper).map(textOf).join("/");

/** Writes the focus, and the path and the value of every entry. */
const read = (zipper: Zipper<Segment<"posix">, unknown>): string => {
  const readPlace = (place: Zipper<Segment<"posix">, unknown>) => [
    pathOf(place),
    extract(place),
  ];
  const places = everyPlace(atTop(root(zipper))).map(readPlace);
  return JSON.stringify([pathOf(zipper), places]);
};

await test("Zipper obeys the functor and comonad laws", () => {
  const places = everyPlace(top);
  assert.equal(new Set(places.map(read)).size, 5);
  checkComonad<ZipperLambda, Segment<"posix">>(zipperComonad, places, read);
});

await test("composeK joins the steps of Option and Result", () => {
  const half = (value: number): Option<number> =>
    value % 2 === 0 ? some(value / 2) : none();
  const less = (value: number): Option<number> =>
    value > 0 ? some(value - 1) : none();
  checkComposeK<OptionLambda, never>(optionMonad, [half, less], [0, 1, 2, 6]);
  const halve = (value: number): Result<number, string> =>
    value % 2 === 0 ? succeed(value / 2) : fail(`odd ${String(value)}`);
  const lower = (value: number): Result<number, string> =>
    value > 0 ? succeed(value - 1) : fail("zero");
  checkComposeK<ResultLambda, string>(resultMonad, [halve, lower], [0, 1, 6]);
  const join = composeK<OptionLambda>(optionMonad);
  assert.deepEqual(join<never, number, number, number>(half, less)(6), some(2));
  assert.deepEqual(join<never, number, number, number>(less, half)(6), none());
});

await test("S5: follow is the down steps joined by composeK", () => {
  const join = composeK<OptionLambda>(optionMonad);
  type Step = (zipper: Posix) => Option<Posix>;
  const joinSteps = (first: Step, second: Step): Step =>
    join<never, Posix, Posix, Posix>(first, second);
  const words = [[], ["b"], ["x"], ["b", "a"], ["b", "x"], ["x", "a"]];
  for (const word of words) {
    const names = word.map(text => name(posix, text));
    const steps = names.map((each): Step => down(each));
    const joined = steps.reduce(joinSteps, some<Posix>);
    const readOption = flatMap((zipper: Posix) => some(read(zipper)));
    assert.deepEqual(
      readOption(follow(names)(top)),
      readOption(joined(top)),
      word.join("/"),
    );
  }
});

await test("Zipper and Tree obey the laws of a traversable", () => {
  const places = everyPlace(top);
  type Names = Segment<"posix">;
  checkTraversable<ZipperLambda, Names>(zipperTraversable, places, read);
  const readTree = (tree: Tree<Names, unknown>) => read(atTop(tree));
  const trees = [root(top), treeOf(1)];
  checkTraversable<TreeLambda, Names>(treeTraversable, trees, readTree);
});

await test("S15, S16: the order is that of the tree at every focus", () => {
  const note = (value: number) => ({ log: [String(value)], value });
  const run = zipperTraversable.traverse(loggedApplicative);
  for (const place of everyPlace(top)) {
    const { log, value } = run<never, number, number>(note)(place);
    assert.deepEqual(log, ["1", "2", "3", "2", "4"]);
    assert.equal(read(value), read(place));
  }
});

await test("a list of 200,000 items keeps each one in its place", () => {
  const items = Array.from({ length: 200_000 }, (_, index) => index);
  const add = (item: number) => item + 1;
  const run = traverseList(identityApplicative)<never, number, number>(add);
  assertSameItems(run(items), items.map(add));
});

await test("a tree of 100,000 levels keeps each value in its place", () => {
  const levels = Array.from({ length: 100_000 }, (_, index) => index);
  const inside = (below: Tree<Segment<"posix">, number>, level: number) =>
    treeOf(level + 1, { a: below });
  const deep = atTop(levels.reduce(inside, treeOf(0)));
  const run = zipperTraversable.traverse(identityApplicative);
  const same = (value: number) => value;
  const done = run<never, number, number>(same)<Segment<"posix">>(deep);
  assertSameItems(valuesOf(done), valuesOf(deep));
});
