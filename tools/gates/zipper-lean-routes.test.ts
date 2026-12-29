import assert from "node:assert/strict";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import {
  parts,
  safePattern,
  safeRender,
  safeRoute,
} from "../../src/facade/routes/index.ts";
import type { SafeResult } from "../../src/facade/zipper/index.ts";
import {
  edit,
  extend,
  extract,
  map,
  replace,
  root,
  safeDown,
  safeInsert,
  safeRemove,
  safeRename,
  safeRouteTo,
  safeTraverse,
  safeUp,
  zipper,
} from "../../src/facade/zipper/index.ts";
import type { Site } from "./zipper-lean-routes.fixtures.ts";
import {
  answers,
  buildTree,
  describedBy,
  labelsOf,
  placesIn,
  positionsOf,
  view,
  writeEdit,
  writeTree,
  writeZipper,
  written,
} from "./zipper-lean-routes.fixtures.ts";

// Compares trees of routes with the model that the proofs in Lean are about.
// The names are the fixed names `id` and `:id`, and three parameters: `id` with
// two conversions, and `x` with the first of them. A refusal in the file is the
// whole failure, so its code and names count too.

const labels = ["id", ":id", "id0", "id1", "x0"];
const add = (value: number) => value + 5;

const good = answers.cases.filter(({ wf }) => wf);
const given = buildTree(answers.given);
assert.ok(given.success);
const givenTree = given.data;

const byLabel = <A>(answer: (label: string) => A) =>
  Object.fromEntries(labels.map(label => [label, answer(label)]));

/** Writes where a move ends, and checks that it left the tree as it was. */
const writeMove =
  (start: Site<number>) => (result: SafeResult<Site<number>, unknown>) => {
    if (!result.success) return result.error;
    assert.deepEqual(
      writeTree(root(result.data)),
      writeTree(root(start)),
      "a move changed the tree",
    );
    return positionsOf(result.data);
  };

const renameTo = (focused: Site<number>, label: string) =>
  writeEdit(safeRename(focused, written(label)));

/** Every second name after each first one that the library accepts. */
const renameAgain = (focused: Site<number>) =>
  Object.fromEntries(
    labels.flatMap(first => {
      const renamed = safeRename(focused, written(first));
      if (!renamed.success) return [];
      const again = labels.map(second => {
        const answer = renameTo(renamed.data, second);
        const alone = renameTo(focused, second);
        return Array.isArray(answer) && isDeepStrictEqual(answer, alone)
          ? null
          : answer;
      });
      return [[first, again]];
    }),
  );

/** Runs a traversal that fails at one value, and notes the calls. */
const failAt = (focused: Site<number>) => (bad: number) => {
  const taken: Array<number> = [];
  const step = (value: number): SafeResult<number, number> => {
    taken.push(value);
    return value === bad
      ? { success: false, error: value }
      : { success: true, data: value };
  };
  const result = safeTraverse(focused, step);
  return { error: result.success ? null : result.error, taken };
};

/** Gives each entry its place in the order of the calls, from 0. */
const countCalls = (focused: Site<number>) => {
  const order: Array<number> = [];
  const counted = safeTraverse(focused, (value): SafeResult<number, never> => ({
    success: true,
    data: order.push(value) - 1,
  }));
  assert.ok(counted.success);
  return { order, counted: writeZipper(counted.data) };
};

/** What the library answers at a place, in the form of the file. */
const answersAt = (
  focused: Site<number>,
): Readonly<Record<string, unknown>> => {
  const move = writeMove(focused);
  const { order, counted } = countCalls(focused);
  return {
    at: positionsOf(focused),
    path: labelsOf(focused),
    extract: extract(focused),
    up: move(safeUp(focused)),
    down: byLabel(label => move(safeDown(focused, written(label)))),
    insert: byLabel(label =>
      writeEdit(safeInsert(focused, written(label), givenTree)),
    ),
    rename: byLabel(label => renameTo(focused, label)),
    again: renameAgain(focused),
    remove: writeEdit(safeRemove(focused)),
    replace: writeZipper(replace(focused, givenTree)),
    edit: writeZipper(edit(focused, add)),
    extend: writeZipper(extend(focused, view)),
    map: writeZipper(map(focused, add)),
    counted,
    order,
    fails: order.map(failAt(focused)),
  };
};

/** Every place of every tree that the library has to accept. */
const everyPlace = () =>
  good.flatMap(({ tree, places }) => {
    const built = buildTree(tree);
    assert.ok(built.success, `refused ${JSON.stringify(tree)}`);
    const top: Site<number> = zipper(built.data);
    const actual = placesIn(top);
    assert.equal(actual.length, places.length);
    return places.flatMap((expected, index) => {
      const focused = actual[index];
      return focused === undefined ? [] : [{ tree, focused, expected }];
    });
  });

/** The fields with one answer for each name, or for several of them. */
const tables = ["down", "insert", "rename", "again"];

/** The number of answers in a field: one, or those of a table or a list. */
const countOf = (name: string, field: unknown): number => {
  if (name === "fails" && Array.isArray(field)) return field.length;
  if (!tables.includes(name)) return 1;
  assert.ok(typeof field === "object" && field !== null);
  const answered: ReadonlyArray<unknown> = Object.values(field);
  return name === "again" ? answered.flat().length : answered.length;
};

await test("the file has every tree of at most four entries", () => {
  assert.equal(answers.size, 4);
  assert.deepEqual(answers.names, {
    id: { fixed: "id" },
    ":id": { fixed: ":id" },
    id0: { name: "id", codec: 0 },
    id1: { name: "id", codec: 1 },
    x0: { name: "x", codec: 0 },
  });
  // The shapes with 1 to 4 entries, and one of 5 names for each but the top.
  const all = 1 + 5 + 2 * 5 ** 2 + 5 * 5 ** 3;
  assert.equal(all, 681);
  assert.equal(answers.cases.length, all);
  const distinct = new Set(
    answers.cases.map(({ tree }) => JSON.stringify(tree)),
  );
  assert.equal(distinct.size, all);
  assert.equal(answers.trees, all);
  assert.equal(good.length, 398);
  assert.equal(answers.wellFormedTrees, 398);
  assert.equal(answers.wellFormedPlaces, 1540);
  assert.equal(everyPlace().length, 1540);
});

await test("a tree of routes answers as the model does at every place", () => {
  const counts: Record<string, number> = {};
  for (const { tree, focused, expected } of everyPlace()) {
    const place = [expected["at"], tree].map(part => JSON.stringify(part));
    const actual = answersAt(focused);
    assert.deepEqual(Object.keys(actual), Object.keys(expected));
    for (const [name, field] of Object.entries(actual)) {
      assert.deepEqual(
        field,
        expected[name],
        `${name} at ${place.join(" of ")}`,
      );
      counts[name] = (counts[name] ?? 0) + countOf(name, field);
    }
  }
  const once = ["at", "path", "extract", "up", "remove", "replace"];
  const whole = ["edit", "extend", "map", "counted", "order"];
  const named = ["down", "insert", "rename"];
  const times = (names: ReadonlyArray<string>, count: number) =>
    Object.fromEntries(names.map(name => [name, count]));
  // The last two were counted by a program that reads neither side.
  assert.deepEqual(counts, {
    ...times([...once, ...whole], 1540),
    ...times(named, 1540 * labels.length),
    again: 23_490,
    fails: 6_020,
  });
});

await test("the library refuses the other trees as the model does", () => {
  const codes: Record<string, number> = {};
  for (const { tree, wf, refused } of answers.cases) {
    assert.equal(refused === null, wf);
    if (wf) continue;
    const built = buildTree(tree);
    assert.ok(!built.success, `accepted ${JSON.stringify(tree)}`);
    assert.deepEqual(built.error, refused, JSON.stringify(tree));
    const { code } = built.error;
    codes[code] = (codes[code] ?? 0) + 1;
  }
  assert.deepEqual(codes, { RepeatedName: 58, SecondParameter: 225 });
});

/** The names of the parameters among some labels. */
const parametersIn = (path: ReadonlyArray<string>) =>
  path.map(describedBy).flatMap(name => ("codec" in name ? [name.name] : []));

/**
 * What `pattern` has to give. A router reads `:id` as a parameter, so a route
 * with that fixed name has no pattern.
 */
const patternOf = (path: ReadonlyArray<string>) => {
  const names = path.map(describedBy);
  const words = names.map(name =>
    "fixed" in name ? name.fixed : `:${name.name}`,
  );
  return path.includes(":id")
    ? { success: false, error: { code: "NoCommonPattern" } }
    : { success: true, data: `/${words.join("/")}` };
};

const partOf = (label: string) => {
  const name = describedBy(label);
  return "fixed" in name
    ? { kind: "fixed", name: name.fixed }
    : { kind: "parameter", name: name.name };
};

/** A value for each conversion that the other one refuses, and its text. */
const values = [7, "seven"];
const wordOf = (label: string) => {
  const name = describedBy(label);
  return "fixed" in name
    ? encodeURIComponent(name.fixed)
    : String(values[name.codec]);
};
const valuesFor = (path: ReadonlyArray<string>) =>
  Object.fromEntries(
    path
      .map(describedBy)
      .flatMap(name =>
        "codec" in name ? [[name.name, values[name.codec]]] : [],
      ),
  );

await test("the route to each place has the names of the model", () => {
  const counts = { patterns: 0, noPattern: 0, repeated: 0 };
  for (const { focused, expected } of everyPlace()) {
    const { path } = expected;
    assert.ok(Array.isArray(path));
    const way: ReadonlyArray<string> = path;
    const found = safeRouteTo(focused);
    const parameters = parametersIn(way);
    const twice = parameters.find((name, at) => parameters.indexOf(name) < at);
    if (twice !== undefined) {
      const error = { code: "RepeatedName", name: twice };
      assert.deepEqual(found, { success: false, error });
      counts.repeated += 1;
      continue;
    }
    const made = safeRoute(way.map(written));
    assert.ok(found.success && made.success);
    const wanted = patternOf(way);
    assert.deepEqual(safePattern(found.data), wanted);
    assert.deepEqual(safePattern(made.data), wanted);
    assert.deepEqual(parts(found.data).path, way.map(partOf));
    const url = { success: true, data: `/${way.map(wordOf).join("/")}` };
    const filled = { path: valuesFor(way), query: {} };
    assert.deepEqual(safeRender(found.data, filled), url);
    counts[wanted.success ? "patterns" : "noPattern"] += 1;
  }
  assert.deepEqual(counts, { patterns: 1042, noPattern: 371, repeated: 127 });
});
