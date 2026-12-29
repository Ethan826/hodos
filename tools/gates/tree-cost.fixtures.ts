import { none, some } from "../../src/domain/option.ts";
import { identity } from "../../src/domain/flow.ts";
import { segmentKinds } from "../../src/domain/tree-name.ts";
import type { Entry, Tree } from "../../src/domain/tree.ts";
import {
  entriesOf,
  entryOf,
  makeTree,
  positionOf,
  setValue,
  valueOf,
} from "../../src/domain/tree.ts";
import { unfold } from "../../src/domain/unfold.ts";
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

const widthOf = (tree: Tree<Name, number>) => entriesOf(tree).length;
const lengthOf = (list: ReadonlyArray<unknown>) => list.length;
const buildTree = () => treeWith([...entries]);

const growing = {
  makeTree: () => giving(buildTree, widthOf, size),
  unfold: () => {
    const step = (count: number) =>
      count < size
        ? some<readonly [number, number]>([count, count + 1])
        : none();
    const build = unfold(step);
    return giving(() => build(0), lengthOf, size);
  },
};

const steady = {
  positionOf: () => {
    const folder = treeWith(entries);
    const find = positionOf(nameAt(size - 1));
    return giving(() => present(find(folder)), identity<number>, size - 1);
  },
  setValue: () => {
    const folder = treeWith(entries);
    const change = setValue(2);
    return giving(() => change(folder), valueOf, 2);
  },
};

report(request, growing, steady);
