import { pipe } from "../../src/domain/flow.ts";
import { succeed } from "../../src/domain/result.ts";
import { resultMonad } from "../../src/domain/result-instances.ts";
import { traverseResults } from "../../src/domain/traverse-results.ts";
import { segmentKinds } from "../../src/domain/tree-name.ts";
import type { Entry } from "../../src/domain/tree.ts";
import {
  entriesOf,
  entryOf,
  makeTree,
  valueOf,
} from "../../src/domain/tree.ts";
import { edit, insert } from "../../src/domain/zipper-edits.ts";
import { extend, map } from "../../src/domain/zipper-extend.ts";
import { traverse } from "../../src/domain/zipper-traverse.ts";
import {
  atTop,
  down,
  extract,
  focusOf,
  follow,
  root,
  segments,
  up,
} from "../../src/domain/zipper.ts";
import type { Name } from "../../test/domain/small-trees.ts";
import { dataOf, present, segment } from "../../test/domain/small-trees.ts";
import { giving, readRequest, report } from "./cost-work.fixtures.ts";

const request = readRequest();
const { size } = request;

const treeWith = (entries: ReadonlyArray<Entry<Name, number>>) =>
  dataOf(makeTree({ kind: segmentKinds.posix, value: 1, entries }));

const numbers = Array.from({ length: size }, (_, index) => index);
const nameAt = (index: number) => segment("f" + String(index));
const leaf = treeWith([]);
const entries = numbers.map(index => entryOf(nameAt(index), leaf));
const same = segment("a");
const add = (value: number) => value + 1;
const change = edit(add);
const addInResult = (value: number) => succeed(add(value));
const traverseAll = traverse(resultMonad)(addInResult);

/** One folder with as many entries as the size, each with the value 1. */
const wide = () => atTop(treeWith(entries));
/** As many folders inside each other as the size, each with the value 1. */
const deep = () =>
  atTop(numbers.reduce(below => treeWith([entryOf(same, below)]), leaf));
const way = numbers.map(() => same);
const bottom = () => pipe(deep(), follow(way), present);
const lastName = () => nameAt(size - 1);
const last = () => pipe(wide(), down(lastName()), present);

/** The last entry of a wide folder, after an edit. */
const editedLast = () => pipe(last(), change);

const widthOf = (folder: ReturnType<typeof wide>) =>
  entriesOf(focusOf(folder)).length;

const growing = {
  follow: () => {
    const top = deep();
    const go = follow(way);
    const reachBottom = () => present(go(top));
    return giving(reachBottom, extract, 1);
  },
  segments: () => {
    const place = bottom();
    const count = (names: ReadonlyArray<Name>) => names.length;
    return giving(() => segments(place), count, size);
  },
  upAfterEdit: () => {
    const edited = editedLast();
    const goUp = () => present(up(edited));
    return giving(goUp, widthOf, size);
  },
  insert: () => {
    const folder = wide();
    const addEntry = insert(same, leaf);
    const grow = () => dataOf(addEntry(folder));
    return giving(grow, widthOf, size + 1);
  },
  root: () => {
    const edited = pipe(bottom(), change);
    return giving(() => root(edited), valueOf, 1);
  },
  extendWide: () => {
    const folder = wide();
    const copy = extend(extract<Name, number>);
    return giving(() => copy(folder), widthOf, size);
  },
  extendDeep: () => {
    const top = deep();
    const copy = extend(extract<Name, number>);
    return giving(() => copy(top), extract, 1);
  },
  mapWide: () => {
    const folder = wide();
    const addToAll = map(add);
    return giving(() => addToAll(folder), extract, 2);
  },
  traverseWide: () => {
    const folder = wide();
    return giving(() => dataOf(traverseAll(folder)), extract, 2);
  },
  traverseDeep: () => {
    const top = deep();
    return giving(() => dataOf(traverseAll(top)), extract, 2);
  },
  resultsWide: () => {
    const collect = traverseResults(addInResult);
    const lengthOf = (list: ReadonlyArray<number>) => list.length;
    return giving(() => dataOf(collect(numbers)), lengthOf, size);
  },
};

const steady = {
  down: () => {
    const folder = wide();
    const go = down(lastName());
    return giving(() => present(go(folder)), extract, 1);
  },
  upUnchanged: () => {
    const unchanged = last();
    const goUp = () => present(up(unchanged));
    return giving(goUp, widthOf, size);
  },
  editBelow: () => {
    const entry = last();
    return giving(() => change(change(entry)), extract, 3);
  },
  edit: () => {
    const folder = wide();
    return giving(() => change(folder), extract, 2);
  },
};

report(request, growing, steady);
