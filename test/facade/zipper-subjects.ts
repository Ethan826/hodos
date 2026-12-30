import assert from "node:assert/strict";
import type { Path } from "../../src/facade/index.ts";
import { posix, textOf } from "../../src/facade/index.ts";
import type {
  NamedTree,
  SafeResult,
  Segment,
  Tree,
  Zipper,
} from "../../src/facade/zipper/index.ts";
import {
  children,
  extract,
  replace,
  root,
  safeFollow,
  safeInsert,
  safeRename,
  segments,
  tree,
  zipper,
} from "../../src/facade/zipper/index.ts";
import type { Row, State } from "../domain/zipper-oracle.ts";
import * as oracle from "../domain/zipper-oracle.ts";

// Moves between the oracle's rows and the values of Hodos, through the public
// functions only.

/** A zipper over a POSIX tree. */
export type Posix<A = number> = Zipper<Segment<"posix">, A>;
/** A path that the movement tests can follow from a focus. */
export type Way = Path<"posix", "rel", "dir">;

/**
 * The names of the searched trees. `__proto__` is special for objects of
 * JavaScript, and an object lists a name such as `1` before the others.
 */
export const alphabet = ["b", "__proto__", "1"];

/** The searched trees have at most this many entries, the top included. */
export const size = 5;

/** A name that no searched tree has. Every object has a member called so. */
export const absent = "constructor";

/** The data of a result that has to be a success. */
export const dataOf = <A>(result: SafeResult<A, unknown>): A => {
  assert.ok(result.success);
  return result.data;
};

/** Builds a tree of Hodos from rows. */
export const treeOf = <A>(
  rows: ReadonlyArray<Row<A>>,
): Tree<Segment<"posix">, A> => {
  const state = { rows, at: "" };
  const [top] = rows;
  assert.ok(top !== undefined);
  const childOf = (name: string): NamedTree<Segment<"posix">, A> => [
    posix.segment(name),
    treeOf(oracle.rowsAt(state, "/" + name)),
  ];
  return tree("posix", top[1], oracle.namesBelow(state, "").map(childOf));
};

/** Builds the relative directory path for a sequence of names. */
export const wayOf: (names: ReadonlyArray<string>) => Way = posix.directoryFrom;

/** Builds a zipper of Hodos at the focus of a state. */
export const zipperOf = <A>({ rows, at }: State<A>): Posix<A> =>
  dataOf(safeFollow(zipper(treeOf(rows)), wayOf(oracle.namesIn(at))));

/** Writes the zipper's location as a path in the oracle. */
export const pathTo = (focused: Posix<unknown>): string =>
  oracle.pathOf(segments(focused).map(textOf));

const rowsFrom = <A>(focused: Posix<A>): ReadonlyArray<Row<A>> => [
  [pathTo(focused), extract(focused)],
  ...children(focused).flatMap(rowsFrom),
];

/** Reads everything that a program can see of a tree. */
export const rowsOf = <A>(
  whole: Tree<Segment<"posix">, A>,
): ReadonlyArray<Row<A>> => rowsFrom(zipper(whole));

/** Reads everything that a program can see of a zipper. */
export const stateOf = <A>(focused: Posix<A>): State<A> => ({
  rows: rowsOf(root(focused)),
  at: pathTo(focused),
});

/** Compares a result with the state of the oracle, or with its refusal. */
export const agree = <A>(
  result: SafeResult<Posix<A>, { readonly code: string }>,
  expected: State<A> | undefined,
  code: string,
) => {
  if (expected === undefined)
    assert.deepEqual(result, { success: false, error: { code } });
  else assert.deepEqual(stateOf(dataOf(result)), expected);
};

/** A small tree that the edits put in. No searched tree has its values. */
export const graft: ReadonlyArray<Row> = [
  ["", 70],
  ["/1", 71],
  ["/b", 72],
  ["/b/new", 73],
];

/** Every state of every searched tree, with the focus at each entry. */
export const statesUpTo = (limit: number): ReadonlyArray<State> =>
  oracle
    .everyTree(alphabet, limit)
    .flatMap(rows => rows.map(([at]) => ({ rows, at })));

/** A zipper of Hodos with what the oracle says that it is. */
export interface Subject {
  readonly focused: Posix;
  readonly state: State;
}

const inserted = ({ focused, state }: Subject): ReadonlyArray<Subject> => {
  const changed = oracle.insert(state, "new", graft);
  assert.ok(changed !== undefined);
  const name = posix.segment("new");
  const result = safeInsert(focused, name, treeOf(graft));
  return [{ focused: dataOf(result), state: changed }];
};

const renamed = ({ focused, state }: Subject): ReadonlyArray<Subject> => {
  const changed = oracle.rename(state, "new");
  if (changed === undefined) return [];
  const result = safeRename(focused, posix.segment("new"));
  return [{ focused: dataOf(result), state: changed }];
};

/**
 * Each zipper as it was built, and with an edit at the focus that no `up` has
 * put into the folder above yet: another tree, one more entry, or a new name.
 */
const variantsOf = (state: State): ReadonlyArray<Subject> => {
  const plain = { focused: zipperOf(state), state };
  const replaced = {
    focused: replace(plain.focused, treeOf(graft)),
    state: oracle.replace(state, graft),
  };
  return [plain, replaced, ...inserted(plain), ...renamed(plain)];
};

/** Each zipper at its initial focus before any edits. */
export const plainSubjects = (limit: number): ReadonlyArray<Subject> =>
  statesUpTo(limit).map(state => ({ focused: zipperOf(state), state }));

/** Each initial zipper and its edited variants. */
export const subjects = (limit: number): ReadonlyArray<Subject> =>
  statesUpTo(limit).flatMap(variantsOf);
