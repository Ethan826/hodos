import * as fc from "fast-check";
import type { Row, State } from "../domain/zipper-oracle.ts";

// Generators of trees for the tests with random cases. They build valid trees:
// the names of a folder are a shuffled part of a fixed list, so no two are the
// same and nothing is thrown away.

/** A tree as the oracle has it. */
export type Rows = ReadonlyArray<Row>;

/** The root row, followed by any rows below it. */
type TreeRows = readonly [Row, ...Rows];

/** Names that differ by case or Unicode form, and names special to objects. */
const pool = ["a", "A", "é", "e\u0301", "0", "10", "__proto__", "toString"];
const childNames = fc.shuffledSubarray(pool, { maxLength: 5 });
const treeRoot = (value: number): Row => ["", value];
const leaf = (row: Row): TreeRows => [row];
const rootRow = fc.integer().map(treeRoot);
const leafRows = rootRow.map(leaf);

const focusedState = (rows: TreeRows): fc.Arbitrary<State> => {
  const focusAt = ([at]: Row): State => ({ rows, at });
  return fc.constantFrom(...rows).map(focusAt);
};

const parentRows = (below: fc.Arbitrary<Rows>): fc.Arbitrary<TreeRows> => {
  const underName = (name: string) => {
    const prepend = ([path, value]: Row): Row => [`/${name}${path}`, value];
    const under = (rows: Rows) => rows.map(prepend);
    return below.map(under);
  };
  const named = (names: ReadonlyArray<string>) =>
    fc.tuple(...names.map(underName));
  const withChildren = ([row, children]: readonly [
    Row,
    ReadonlyArray<Rows>,
  ]): TreeRows => [row, ...children.flat()];
  return fc.tuple(rootRow, childNames.chain(named)).map(withChildren);
};

/** One of the names used to generate trees. */
export const name = fc.constantFrom(...pool);

/** The names of a way, from none to four. */
export const word = fc.array(name, { maxLength: 4 });

const treeRowsOfDepth = (depth: number): fc.Arbitrary<TreeRows> => {
  let rows = leafRows;
  for (let level = 0; level < depth; level += 1) rows = parentRows(rows);
  return rows;
};

/** The rows of a tree that is at most `depth` levels deep below its top. */
export const rowsOfDepth: (depth: number) => fc.Arbitrary<Rows> =
  treeRowsOfDepth;

/** A tree with the focus at any of its entries. */
export const state: fc.Arbitrary<State> =
  treeRowsOfDepth(3).chain(focusedState);
