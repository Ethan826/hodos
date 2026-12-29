import assert from "node:assert/strict";
import type { Option } from "../../src/domain/option.ts";
import { none } from "../../src/domain/option.ts";
import * as posix from "../../src/domain/posix.ts";
import type { Result } from "../../src/domain/result.ts";
import { fail } from "../../src/domain/result.ts";
import { textOf } from "../../src/domain/segment.ts";
import { insert, rename } from "../../src/domain/zipper-edits.ts";
import type { Zipper } from "../../src/domain/zipper.ts";
import {
  atTop,
  follow,
  replace,
  root,
  segments,
} from "../../src/domain/zipper.ts";
import { names } from "./fixtures.ts";
import type { Name } from "./small-trees.ts";
import {
  checkDerived,
  dataOf,
  everyRows,
  graft,
  present,
  rowsOf,
  segment,
  treeOf,
} from "./small-trees.ts";
import type { Row, State } from "./zipper-oracle.ts";
import * as oracle from "./zipper-oracle.ts";

// Every small tree with the focus at each of its entries, before and after an
// edit, and the comparison with the oracle.

export type Focused = Zipper<Name, number>;

export const stateOf = (focused: Focused): State => ({
  rows: rowsOf(root(focused)),
  at: oracle.pathOf(segments(focused).map(textOf)),
});

/** Compares a move with the state of the oracle, or with no answer. */
export const agreeMove = (
  moved: Option<Focused>,
  expected: State | undefined,
) => {
  if (expected === undefined) assert.deepEqual(moved, none());
  else assert.deepEqual(stateOf(present(moved)), expected);
};

/**
 * Compares an edit with the state of the oracle, or with its refusal. After an
 * edit, the index of names and the size have to be right in the whole tree.
 */
export const agreeEdit = (
  edited: Result<Focused, unknown>,
  expected: State | undefined,
  refusal: unknown,
) => {
  if (expected === undefined) {
    assert.deepEqual(edited, fail(refusal));
    return;
  }
  const after = dataOf(edited);
  assert.deepEqual(stateOf(after), expected);
  checkDerived(root(after));
};

/** A zipper of Hodos with what the oracle says that it is. */
export interface Subject {
  readonly focused: Focused;
  readonly state: State;
}

const subjectAt =
  (rows: ReadonlyArray<Row>) =>
  ([at]: Row): Subject => {
    const way = names(posix, oracle.namesIn(at));
    const focused = present(follow(way)(atTop(treeOf(rows))));
    return { focused, state: { rows, at } };
  };

/** Each searched tree, with the focus at each of its entries. */
export const plainSubjects: ReadonlyArray<Subject> = everyRows().flatMap(rows =>
  rows.map(subjectAt(rows)),
);

const inserted = ({ focused, state }: Subject): Subject => {
  const changed = oracle.insert(state, "new", graft);
  assert.ok(changed !== undefined);
  const edited = insert(segment("new"), treeOf(graft))(focused);
  return { focused: dataOf(edited), state: changed };
};

const renamed = ({ focused, state }: Subject): ReadonlyArray<Subject> => {
  const changed = oracle.rename(state, "new");
  if (changed === undefined) return [];
  const edited = rename(segment("new"))(focused);
  return [{ focused: dataOf(edited), state: changed }];
};

/**
 * Each zipper as it was built, and with an edit at the focus that no `up` has
 * put into the folder above yet: another tree, one more entry, or a new name.
 */
const variantsOf = (plain: Subject): ReadonlyArray<Subject> => [
  plain,
  {
    focused: replace(treeOf(graft))(plain.focused),
    state: oracle.replace(plain.state, graft),
  },
  inserted(plain),
  ...renamed(plain),
];

export const subjects: ReadonlyArray<Subject> =
  plainSubjects.flatMap(variantsOf);
