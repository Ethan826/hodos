import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Schema } from "effect";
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
  focus,
  root,
  safeTree,
  segments,
  zipper,
} from "../../src/facade/zipper/index.ts";
import { repository } from "./lint-fixtures.ts";

/**
 * What the model in Lean answers, which `lean/Compare.lean` wrote. The file
 * is beside the repository, because the proofs are not part of it yet.
 */
const answersFile = join(repository, "../lean/comparison.json");

/** The answers at one place of a tree, by the name of the function. */
export type Place = Readonly<Record<string, unknown>>;

const Case = Schema.Struct({
  tree: Schema.Unknown,
  wf: Schema.Boolean,
  places: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
});
const Answers = Schema.Struct({
  given: Schema.Unknown,
  products: Schema.Array(
    Schema.Tuple([Schema.String, Schema.String, Schema.String]),
  ),
  cases: Schema.Array(Case),
});

/** Reads the file, and fails if it does not have the form of Compare.lean. */
export const readAnswers = () => {
  const answers: unknown = JSON.parse(readFileSync(answersFile, "utf8"));
  const isAnswers = Schema.is(Answers);
  assert.ok(isAnswers(answers));
  return answers;
};

export type Posix<A> = Zipper<Segment<"posix">, A>;

/** A tree as the file writes it: a value, and pairs of a name and a tree. */
type Written<A> = readonly [
  value: A,
  entries: ReadonlyArray<readonly [name: string, tree: Written<A>]>,
];

/** Builds a tree from the file, or gives the first failure of `safeTree`. */
export const buildTree = (
  written: unknown,
): ReturnType<typeof safeTree<"posix", number>> => {
  assert.ok(Array.isArray(written) && Array.isArray(written[1]));
  const value: unknown = written[0];
  assert.ok(typeof value === "number");
  const entries: ReadonlyArray<unknown> = written[1];
  const below: Array<NamedTree<Segment<"posix">, number>> = [];
  for (const entry of entries) {
    assert.ok(Array.isArray(entry) && typeof entry[0] === "string");
    const built = buildTree(entry[1]);
    if (!built.success) return built;
    below.push([posix.segment(entry[0]), built.data]);
  }
  return safeTree("posix", value, below);
};

const nameOf = (focused: Posix<unknown>): string =>
  segments(focused).map(textOf).at(-1) ?? "";

const writeFrom = <A>(focused: Posix<A>): Written<A> => [
  extract(focused),
  children(focused).map(child => [nameOf(child), writeFrom(child)]),
];

/** Writes a tree as the file does. */
export const writeTree = <A>(whole: Tree<Segment<"posix">, A>): Written<A> =>
  writeFrom(zipper(whole));

/** The indices on the way from the top to the focus, as the file has them. */
export const positionsOf = (focused: Posix<unknown>): ReadonlyArray<number> => {
  let folder: Posix<unknown> | undefined = zipper(root(focused));
  const positions: Array<number> = [];
  for (const name of segments(focused).map(textOf)) {
    assert.ok(folder !== undefined);
    const below: ReadonlyArray<Posix<unknown>> = children(folder);
    const position = below.findIndex(child => nameOf(child) === name);
    positions.push(position);
    folder = below[position];
  }
  return positions;
};

/** Every place of a tree, in the order of the file. */
export const placesIn = <A>(focused: Posix<A>): ReadonlyArray<Posix<A>> => [
  focused,
  ...children(focused).flatMap(placesIn),
];

/** Writes a zipper as the file does: the positions, and the whole tree. */
export const writeZipper = <A>(focused: Posix<A>) => [
  positionsOf(focused),
  writeTree(root(focused)),
];

/** Writes the result of an edit. The model has only `null` for a failure. */
export const writeEdit = (result: SafeResult<Posix<number>, unknown>) =>
  result.success ? writeZipper(result.data) : null;

const digitsOf = (focused: Posix<unknown>): string =>
  String(extract(focused)) + children(focused).map(digitsOf).join("");

/** The function that the model gives to `extend`, written again here. */
export const view = (focused: Posix<unknown>): string =>
  [
    segments(focused).map(textOf).join("/"),
    digitsOf(zipper(focus(focused))),
    digitsOf(zipper(root(focused))),
  ].join("|");
