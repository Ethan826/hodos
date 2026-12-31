import assert from "node:assert/strict";
import { test } from "node:test";
import {
  map,
  safeSequence,
  safeTraverse,
} from "../../src/facade/zipper/index.ts";
import type { SafeResult } from "../../src/facade/zipper/index.ts";
import type { Row, State } from "../domain/zipper-oracle.ts";
import type { Posix } from "./zipper-subjects.ts";
import { dataOf, stateOf, zipperOf } from "./zipper-subjects.ts";

const rows = ["", "/b", "/b/x", "/b/y", "/a", "/a/x"].map(
  (path, index): Row => [path, index],
);
const state: State = { rows, at: "/a" };
const focused: Posix = zipperOf(state);
const doubled = {
  ...state,
  rows: rows.map(([path, value]) => [path, value * 2]),
};

/** Records the calls of a step that fails from the value 3 on. */
const recording = <R>(
  succeed: (value: number) => R,
  refuse: (reason: string) => R,
) => {
  const called: Array<number> = [];
  const step = (value: number) => {
    called.push(value);
    return value < 3 ? succeed(value * 2) : refuse(`bad ${String(value)}`);
  };
  return { called, step };
};

const upToFailure = [0, 1, 2, 3];

await test("the plain entry collects results, and stops at a failure", () => {
  const double = (value: number): SafeResult<number, never> => ({
    success: true,
    data: value * 2,
  });
  assert.deepEqual(stateOf(dataOf(safeTraverse(focused, double))), doubled);
  assert.deepEqual(
    stateOf(dataOf(safeSequence(map(focused, double)))),
    doubled,
  );
  const { called, step } = recording<SafeResult<number, string>>(
    data => ({ success: true, data }),
    error => ({ success: false, error }),
  );
  assert.deepEqual(safeTraverse(focused, step), {
    success: false,
    error: "bad 3",
  });
  assert.deepEqual(called, upToFailure);
});

await test("safeSequence gives the first failure in the tree", () => {
  const refuse = (value: number): SafeResult<number, string> =>
    value < 3
      ? { success: true, data: value }
      : { success: false, error: `bad ${String(value)}` };
  assert.deepEqual(safeSequence(map(focused, refuse)), {
    success: false,
    error: "bad 3",
  });
});

await test("a step gets the value and nothing else", () => {
  const inputs: Array<number> = [];
  const step = (
    ...input: ReadonlyArray<unknown>
  ): SafeResult<number, never> => {
    inputs.push(input.length);
    return { success: true, data: 0 };
  };
  dataOf(safeTraverse(focused, step));
  assert.deepEqual(inputs, [1, 1, 1, 1, 1, 1]);
});
