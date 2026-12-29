import { pipe } from "../../src/domain/flow.ts";
import { segmentKinds } from "../../src/domain/tree-name.ts";
import type { Entry } from "../../src/domain/tree.ts";
import {
  entriesOf,
  entryOf,
  makeTree,
  valueOf,
} from "../../src/domain/tree.ts";
import { edit, insert } from "../../src/domain/zipper-edits.ts";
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

/** One folder with as many entries as the size, each with the value 1. */
const wide = () => atTop(treeWith(entries));
/** As many folders inside each other as the size, each with the value 1. */
const deep = () =>
  atTop(numbers.reduce(below => treeWith([entryOf(same, below)]), leaf));
const way = numbers.map(() => same);
const bottom = () => present(follow(way)(deep()));

const growing = {
  follow: () => {
    const top = deep();
    return giving(() => present(follow(way)(top)), extract, 1);
  },
  segments: () => {
    const place = bottom();
    const count = (names: ReadonlyArray<Name>) => names.length;
    return giving(() => segments(place), count, size);
  },
  upAfterEdit: () => {
    const edited = editedLast();
    const countNames = (folder: typeof edited) =>
      entriesOf(focusOf(folder)).length;
    return giving(() => present(up(edited)), countNames, size);
  },
  insert: () => {
    const folder = wide();
    const add = insert(same, leaf);
    const countNames = (grown: typeof folder) =>
      entriesOf(focusOf(grown)).length;
    return giving(() => dataOf(add(folder)), countNames, size + 1);
  },
  root: () => {
    const edited = edit(add)(bottom());
    return giving(() => root(edited), valueOf, 1);
  },
};

/** The last entry of a wide folder, after an edit. */
const editedLast = () =>
  pipe(wide(), down(nameAt(size - 1)), present, edit(add));

const steady = {
  down: () => {
    const folder = wide();
    const go = down(nameAt(size - 1));
    return giving(() => present(go(folder)), extract, 1);
  },
  upUnchanged: () => {
    const last = present(down(nameAt(size - 1))(wide()));
    const widthOf = (folder: typeof last) => entriesOf(focusOf(folder)).length;
    return giving(() => present(up(last)), widthOf, size);
  },
  editBelow: () => {
    const last = present(down(nameAt(size - 1))(wide()));
    const change = edit(add);
    return giving(() => change(change(last)), extract, 3);
  },
  edit: () => {
    const folder = wide();
    const change = edit(add);
    return giving(() => change(folder), extract, 2);
  },
};

report(request, growing, steady);
