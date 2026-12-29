import type { SecondParameter } from "../../src/domain/invalid-zipper.ts";
import { secondParameter } from "../../src/domain/invalid-zipper.ts";
import { notAName } from "../../src/domain/name-kind.ts";
import type { Option } from "../../src/domain/option.ts";
import { none, some } from "../../src/domain/option.ts";
import { fail, succeed } from "../../src/domain/result.ts";
import type { PathParameter } from "../../src/domain/route-pieces.ts";
import type { NameKind } from "../../src/domain/tree-name.ts";
import { entryOf, makeTree } from "../../src/domain/tree.ts";
import { dataOf } from "./small-trees.ts";

// Two names can differ and still have one key, as two parameters of a route
// do. The kind here does so for names that begin with the same letter. A name
// that begins with "q" clashes, and any other counts as taken.

/** Builds a test name with the text used by the shared-key fixture. */
export const parameter = (name: string): PathParameter => ({
  name,
  codec: {
    read: succeed,
    write: () => succeed(name),
    choices: [],
    equals: Object.is,
  },
});

const clash = (
  first: PathParameter,
  second: PathParameter,
): Option<SecondParameter> =>
  first.name.startsWith("q")
    ? some(secondParameter(first.name, second.name))
    : none();

const kind: NameKind<PathParameter> = {
  word: "route",
  keyOf: ({ name }) => name.slice(0, 1),
  isSame: (left, right) => left.name === right.name,
  clash,
  admit: () => fail(notAName()),
  show: ({ name }) => name,
};

/** Builds a folder whose names share a key if their first letters match. */
export const make = (value: number, names: ReadonlyArray<string>) => {
  const leafOf = (name: string, index: number) => {
    const leaf = dataOf(makeTree({ kind, value: index, entries: [] }));
    return entryOf(parameter(name), leaf);
  };
  return makeTree({ kind, value, entries: names.map(leafOf) });
};

/** A folder whose second name would clash with any other name starting in q. */
export const folder = dataOf(make(9, ["a1", "q1", "b1"]));
