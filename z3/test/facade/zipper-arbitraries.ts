import * as fc from "fast-check";
import type { Row, State } from "../domain/zipper-oracle.ts";

// Generators of trees for the tests with random cases. They build valid trees:
// the names of a folder are a shuffled part of a fixed list, so no two are the
// same and nothing is thrown away.

/** Names that are easy to take for each other, or that JavaScript has. */
const pool = ["a", "A", "é", "e\u0301", "0", "10", "__proto__", "toString"];
/** One of these names. */
export const name = fc.constantFrom(...pool);
/** The names of a way, from none to four. */
export const word = fc.array(name, { maxLength: 4 });

/** A tree as the oracle has it. */
export type Rows = ReadonlyArray<Row>;

const under = (name: string, rows: Rows) =>
  rows.map(([path, value]): Row => [`/${name}${path}`, value]);

/** The rows of a tree that is at most `depth` levels deep below its top. */
export const rowsOfDepth = (depth: number): fc.Arbitrary<Rows> => {
  const top = fc.integer().map((value): Row => ["", value]);
  if (depth === 0) return top.map(row => [row]);
  const below = rowsOfDepth(depth - 1);
  const named = (names: ReadonlyArray<string>) =>
    fc.tuple(...names.map(each => below.map(rows => under(each, rows))));
  const lists = fc.shuffledSubarray(pool, { maxLength: 5 }).chain(named);
  return fc.tuple(top, lists).map(([row, rows]) => [row, ...rows.flat()]);
};

/** A tree with the focus at any of its entries. */
export const state: fc.Arbitrary<State> = rowsOfDepth(3).chain(rows =>
  fc
    .nat({ max: rows.length - 1 })
    .map(index => ({ rows, at: rows[index]?.[0] ?? "" })),
);
