import assert from "node:assert/strict";
import * as E from "fp-ts/lib/Either.js";
import * as forFpTs from "../../src/facade/fp-ts/zipper/index.ts";
import { posix } from "../../src/facade/index.ts";
import type { SafeResult } from "../../src/facade/routes/index.ts";
import type { Segment, Tree, Zipper } from "../../src/facade/zipper/index.ts";
import {
  children,
  edit,
  extend,
  extract,
  map,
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
import { measureWork } from "./cost-measurement.fixtures.ts";

const [workload = "", rawSize, repetitions] = process.argv.slice(2);
const size = Number(rawSize);
assert.ok(Number.isSafeInteger(size) && size > 0);

type Files = Tree<Segment<"posix">, number>;
type Place = Zipper<Segment<"posix">, number>;

/** A call to measure, and the number that `read` has to give after it. */
interface Work {
  readonly call: () => unknown;
  readonly read: () => unknown;
  readonly expected: number;
}

/** Checks one part of a result after the measurement, so it costs nothing. */
const giving = <A>(
  call: () => A,
  readResult: (result: A) => number,
  expected: number,
): Work => {
  const kept: Array<A> = [];
  const keep = () => {
    kept[0] = call();
  };
  const read = () => {
    assert.equal(kept.length, 1);
    return kept.map(readResult)[0];
  };
  return { call: keep, read, expected };
};

const dataOf = <A>(result: SafeResult<A, unknown>): A => {
  assert.ok(result.success);
  return result.data;
};

const numbers = Array.from({ length: size }, (_, index) => index);
const nameAt = (index: number) => posix.segment("f" + String(index));
const other = posix.segment("other");
const same = posix.segment("a");
const leaf = tree("posix", 1);
const add = (value: number) => value + 1;
const succeed = (value: number): SafeResult<number, never> => ({
  success: true,
  data: value + 1,
});

const entries = numbers.map(index => [nameAt(index), leaf] as const);
/** One folder with as many entries as the size, each with the value 1. */
const wide = (): Place => zipper(tree("posix", 1, entries));
/** As many folders inside each other as the size, each with the value 1. */
const deep = (): Files =>
  numbers.reduce<Files>(below => tree("posix", 1, [[same, below]]), leaf);
const way = posix.directory(numbers.map(() => same));
const bottom = (): Place => dataOf(safeFollow(zipper(deep()), way));
const lastOf = (folder: Place): Place =>
  dataOf(safeDown(folder, nameAt(size - 1)));

const widthOf = (folder: Place): number => children(folder).length;
const valueOf = (place: Place): number => extract(place);
const topValue = (whole: Files): number => extract(zipper(whole));

/** Calls that may take time in proportion to the size. */
const growing: Readonly<Record<string, () => Work>> = {
  tree: () => giving(wide, widthOf, size),
  insert: () => {
    const folder = wide();
    return giving(
      () => dataOf(safeInsert(folder, other, leaf)),
      widthOf,
      size + 1,
    );
  },
  remove: () => {
    const last = lastOf(wide());
    return giving(() => dataOf(safeRemove(last)), widthOf, size - 1);
  },
  upAfterEdit: () => {
    const edited = edit(lastOf(wide()), add);
    const sum = (folder: Place) => valueOf(lastOf(folder));
    return giving(() => dataOf(safeUp(edited)), sum, 2);
  },
  upAfterRename: () => {
    const renamed = dataOf(safeRename(lastOf(wide()), other));
    const find = (folder: Place) => valueOf(dataOf(safeDown(folder, other)));
    return giving(() => dataOf(safeUp(renamed)), find, 1);
  },
  follow: () => {
    const top = zipper(deep());
    return giving(() => dataOf(safeFollow(top, way)), valueOf, 1);
  },
  segments: () => {
    const place = bottom();
    return giving(
      () => segments(place),
      names => names.length,
      size,
    );
  },
  root: () => {
    const edited = edit(bottom(), add);
    return giving(() => root(edited), topValue, 1);
  },
  extendWide: () => {
    const folder = wide();
    return giving(() => extend(folder, valueOf), widthOf, size);
  },
  extendDeep: () => {
    const top = zipper(deep());
    return giving(() => extend(top, valueOf), valueOf, 1);
  },
  mapWide: () => {
    const folder = wide();
    return giving(() => map(folder, add), valueOf, 2);
  },
  traverseWide: () => {
    const folder = wide();
    return giving(() => dataOf(safeTraverse(folder, succeed)), valueOf, 2);
  },
  traverseDeep: () => {
    const top = zipper(deep());
    return giving(() => dataOf(safeTraverse(top, succeed)), valueOf, 2);
  },
  traverseEither: () => {
    const traverse = forFpTs.traverse(E.Applicative);
    const step = traverse((value: number) => E.right<never, number>(value + 1));
    const folder = wide();
    const read = (result: E.Either<never, Place>) => {
      assert.ok(E.isRight(result));
      return valueOf(result.right);
    };
    return giving(() => step(folder), read, 2);
  },
};

/** Calls that take the same time, whatever the size. */
const steady: Readonly<Record<string, () => Work>> = {
  down: () => {
    const folder = wide();
    const name = nameAt(size - 1);
    return giving(() => dataOf(safeDown(folder, name)), valueOf, 1);
  },
  upUnchanged: () => {
    const last = lastOf(wide());
    return giving(() => dataOf(safeUp(last)), widthOf, size);
  },
  edit: () => {
    const folder = wide();
    return giving(() => edit(folder, add), valueOf, 2);
  },
  rename: () => {
    const last = lastOf(wide());
    return giving(() => dataOf(safeRename(last, other)), valueOf, 1);
  },
};

/** A steady call is too short for the clock, so one run makes many calls. */
const callsInRun = 1_000;
const makeMany = (call: () => unknown) => () => {
  for (let count = 0; count < callsInRun; count += 1) call();
};

const growingWork = growing[workload]?.();
const steadyWork = steady[workload]?.();
const chosen = growingWork ?? steadyWork;
assert.ok(chosen !== undefined, "unknown workload " + workload);
const run = steadyWork === undefined ? chosen.call : makeMany(steadyWork.call);
const cost = measureWork(run, repetitions);
assert.equal(chosen.read(), chosen.expected);
console.log(JSON.stringify(cost));
