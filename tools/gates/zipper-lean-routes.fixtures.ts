import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Schema } from "effect";
import { partsOf } from "../../src/domain/conversion.ts";
import { segments } from "../../src/domain/zipper.ts";
import { textOf } from "../../src/facade/index.ts";
import type { Part } from "../../src/facade/routes/index.ts";
import { integer, param, text } from "../../src/facade/routes/index.ts";
import type {
  NamedTree,
  RouteName,
  SafeResult,
  Tree,
  Zipper,
} from "../../src/facade/zipper/index.ts";
import {
  children,
  extract,
  focus,
  root,
  safeDown,
  safeRouteTree,
  safeUp,
  zipper,
} from "../../src/facade/zipper/index.ts";
import { repository } from "./lint-fixtures.ts";

/**
 * What the model in Lean answers for trees of routes. `lean/CompareRoutes.lean`
 * wrote it, and its head describes the form. The file is beside the
 * repository, because the proofs are not part of it yet.
 */
const answersFile = join(repository, "proofs/zipper/comparison-routes.json");

const Fixed = Schema.Struct({ fixed: Schema.String });
const Parameter = Schema.Struct({ name: Schema.String, codec: Schema.Number });
const Answers = Schema.Struct({
  size: Schema.Number,
  names: Schema.Record(Schema.String, Schema.Union([Fixed, Parameter])),
  trees: Schema.Number,
  wellFormedTrees: Schema.Number,
  wellFormedPlaces: Schema.Number,
  given: Schema.Unknown,
  cases: Schema.Array(
    Schema.Struct({
      tree: Schema.Unknown,
      wf: Schema.Boolean,
      refused: Schema.Unknown,
      places: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
    }),
  ),
});

const readAnswers = () => {
  const read: unknown = JSON.parse(readFileSync(answersFile, "utf8"));
  const isAnswers = Schema.is(Answers);
  assert.ok(isAnswers(read));
  return read;
};

export const answers = readAnswers();

export type Site<A> = Zipper<RouteName, A>;

/** The conversions that the file calls 0 and 1. */
const conversions = [integer, text];

const conversionAt = (codec: number) => {
  const conversion = conversions[codec];
  assert.ok(conversion !== undefined);
  return conversion;
};

/** What the file says of the name that a label such as `id0` stands for. */
export const describedBy = (label: string) => {
  const name = answers.names[label];
  assert.ok(name !== undefined);
  return name;
};

/**
 * The name as a program writes it. Each call makes another object for a
 * parameter, so a library that compares the objects does not pass.
 */
export const written = (label: string): Part => {
  const name = describedBy(label);
  return "fixed" in name
    ? name.fixed
    : param(name.name, conversionAt(name.codec));
};

/** Whether a name inside a tree is the one that a label stands for. */
const standsFor = (piece: RouteName) => (label: string) => {
  const name = describedBy(label);
  if ("fixed" in piece)
    return "fixed" in name && textOf(piece.fixed) === name.fixed;
  return (
    "codec" in name
    && piece.name === name.name
    && piece.codec === partsOf(conversionAt(name.codec)).codec
  );
};

const labelOf = (piece: RouteName): string => {
  const found = Object.keys(answers.names).filter(standsFor(piece));
  const [label] = found;
  assert.ok(label !== undefined && found.length === 1);
  return label;
};

/**
 * The labels from the top to the focus. The public `segments` has types for
 * names of files only, so this calls the function under it.
 */
export const labelsOf = (focused: Site<unknown>): ReadonlyArray<string> =>
  segments(focused).map(labelOf);

/** A tree as the file writes it: a value, and pairs of a label and a tree. */
type Written<A> = readonly [
  value: A,
  entries: ReadonlyArray<readonly [label: string, tree: Written<A>]>,
];

/** Builds a tree from the file, or gives the first failure on the way. */
export const buildTree = (
  source: unknown,
): ReturnType<typeof safeRouteTree<number, []>> => {
  assert.ok(Array.isArray(source) && Array.isArray(source[1]));
  const value: unknown = source[0];
  assert.ok(typeof value === "number");
  const entries: ReadonlyArray<unknown> = source[1];
  const below: Array<NamedTree<RouteName, number>> = [];
  for (const entry of entries) {
    assert.ok(Array.isArray(entry) && typeof entry[0] === "string");
    const built = buildTree(entry[1]);
    if (!built.success) return built;
    below.push([written(entry[0]), built.data]);
  }
  const list: ReadonlyArray<NamedTree<RouteName, number>> = below;
  return safeRouteTree(value, list);
};

const lastLabel = (focused: Site<unknown>): string => {
  const label = labelsOf(focused).at(-1);
  assert.ok(label !== undefined);
  return label;
};

/**
 * Checks that `safeDown` finds the entries that `children` shows, and no
 * other. A tree finds its names by an index, which an edit can leave wrong.
 */
const checkIndex = (focused: Site<unknown>) => {
  const shown = children(focused).map(child => [
    lastLabel(child),
    extract(child),
  ]);
  const found = shown.map(([label]) => label);
  for (const label of Object.keys(answers.names)) {
    const below = safeDown(focused, written(label));
    assert.equal(below.success, found.includes(label), `down to ${label}`);
    if (!below.success) continue;
    const entry = [lastLabel(below.data), extract(below.data)];
    assert.deepEqual(entry, shown[found.indexOf(label)]);
  }
};

const writeFrom = <A>(focused: Site<A>): Written<A> => {
  checkIndex(focused);
  return [
    extract(focused),
    children(focused).map(child => [lastLabel(child), writeFrom(child)]),
  ];
};

/** Writes a tree as the file does. */
export const writeTree = <A>(whole: Tree<RouteName, A>): Written<A> => {
  const top: Site<A> = zipper(whole);
  return writeFrom(top);
};

/** The indices on the way from the top to the focus, as the file has them. */
export const positionsOf = (focused: Site<unknown>): ReadonlyArray<number> => {
  let folder: Site<unknown> | undefined = zipper(root(focused));
  const positions: Array<number> = [];
  for (const label of labelsOf(focused)) {
    assert.ok(folder !== undefined);
    const below: ReadonlyArray<Site<unknown>> = children(folder);
    const position = below.findIndex(child => lastLabel(child) === label);
    positions.push(position);
    folder = below[position];
  }
  return positions;
};

/** Every place of a tree, in the order of the file. */
export const placesIn = <A>(focused: Site<A>): ReadonlyArray<Site<A>> => [
  focused,
  ...children(focused).flatMap(placesIn),
];

/** Writes a zipper as the file does: the positions, and the whole tree. */
export const writeZipper = <A>(focused: Site<A>) => [
  positionsOf(focused),
  writeTree(root(focused)),
];

/** Writes the result of an edit, or the failure as the library gives it. */
export const writeEdit = (result: SafeResult<Site<number>, unknown>) =>
  result.success ? writeZipper(result.data) : result.error;

const digitsOf = (focused: Site<unknown>): string =>
  String(extract(focused)) + children(focused).map(digitsOf).join("");

const digitsIn = (whole: Tree<RouteName, unknown>): string => {
  const top: Site<unknown> = zipper(whole);
  return digitsOf(top);
};

const valueAt = (result: SafeResult<Site<unknown>, unknown>): string =>
  result.success ? String(extract(result.data)) : "-";

/** The function that the model gives to `extend`, written again here. */
export const view = (focused: Site<unknown>): string => {
  const valueBelow = (label: string) =>
    valueAt(safeDown(focused, written(label)));
  return [
    labelsOf(focused).join("/"),
    digitsIn(focus(focused)),
    digitsIn(root(focused)),
    valueAt(safeUp(focused)),
    Object.keys(answers.names).map(valueBelow).join(""),
  ].join("|");
};
