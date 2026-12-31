import assert from "node:assert/strict";
import { test } from "node:test";
import type { TraverseOptions } from "../../src/facade/zipper/index.ts";
import {
  extract,
  map,
  root,
  sequenceAsync,
  traverseAsync,
} from "../../src/facade/zipper/index.ts";
import * as oracle from "../domain/zipper-oracle.ts";
import type { Posix } from "./zipper-subjects.ts";
import { rowsOf, stateOf, zipperOf } from "./zipper-subjects.ts";

/** Seven entries, with the values 0 to 6 in the order of the rows. */
const rows = ["", "/b", "/b/x", "/b/y", "/a", "/a/x", "/c"].map(
  (path, index): oracle.Row => [path, index],
);
const state = { rows, at: "/a" };
const focused: Posix = zipperOf(state);

const pause = (turns: number): Promise<void> =>
  turns === 0
    ? Promise.resolve()
    : Promise.resolve().then(() => pause(turns - 1));

/** Runs a traversal, and records the calls and how many ran at once. */
const observe = async (
  isBad: (value: number) => boolean,
  options?: TraverseOptions,
  turnsOf: (value: number) => number = value => 20 - 2 * value,
) => {
  const called: Array<number> = [];
  let running = 0;
  let most = 0;
  const step = async (value: number) => {
    called.push(value);
    running += 1;
    most = Math.max(most, running);
    await pause(turnsOf(value));
    running -= 1;
    return isBad(value)
      ? Promise.reject(new Error(`bad ${String(value)}`))
      : value * 10;
  };
  const [outcome] = await Promise.allSettled([
    traverseAsync(focused, step, options),
  ]);
  const atFailure = called.length;
  await pause(200);
  assert.equal(called.length, atFailure, "a call started after the end");
  return { outcome, called, most };
};

const reasonOf = (outcome: PromiseSettledResult<unknown>) =>
  outcome.status === "rejected" ? String(outcome.reason) : outcome.status;

const good = () => false;

await test("one call runs at a time, in the order of the tree", async () => {
  const { outcome, called, most } = await observe(good);
  assert.equal(most, 1);
  assert.deepEqual(called, [0, 1, 2, 3, 4, 5, 6]);
  assert.ok(outcome.status === "fulfilled");
  assert.deepEqual(stateOf(outcome.value), {
    rows: rows.map(([path, value]) => [path, value * 10]),
    at: "/a",
  });
});

await test("after a failure no call starts", async () => {
  const { outcome, called } = await observe(value => value === 2 || value > 3);
  assert.equal(reasonOf(outcome), "Error: bad 2");
  assert.deepEqual(called, [0, 1, 2]);
});

await test("never more than the limit run at once", async () => {
  for (const concurrency of [1, 2, 3, 7, 8, Infinity]) {
    const { outcome, called, most } = await observe(good, { concurrency });
    assert.equal(most, Math.min(concurrency, 7), String(concurrency));
    assert.equal(called.length, 7);
    // Later calls in each group take fewer turns. Each value keeps its place.
    assert.ok(outcome.status === "fulfilled");
    assert.deepEqual(
      rowsOf(root(outcome.value)),
      rows.map(([path, value]) => [path, value * 10]),
    );
  }
});

await test("with a limit, no call starts after a failure", async () => {
  // Of the first three calls the third ends first, and fails.
  const { outcome, called } = await observe(value => value === 2, {
    concurrency: 3,
  });
  assert.equal(reasonOf(outcome), "Error: bad 2");
  assert.deepEqual(called, [0, 1, 2]);
});

await test("several failures at once give the first in time", async () => {
  const { outcome } = await observe(() => true, { concurrency: 4 });
  assert.equal(reasonOf(outcome), "Error: bad 3");
});

await test("a step that throws is a failure like any other", async () => {
  const called: Array<number> = [];
  const step = (value: number) => {
    called.push(value);
    assert.notEqual(value, 1, "thrown");
    return Promise.resolve(value);
  };
  const [outcome] = await Promise.allSettled([traverseAsync(focused, step)]);
  assert.match(reasonOf(outcome), /thrown/);
  assert.deepEqual(called, [0, 1]);
});

await test("a limit that is not a whole number from 1 is refused", () => {
  const called: Array<number> = [];
  const step = (value: number) => Promise.resolve(called.push(value));
  for (const concurrency of [0, -1, 1.5, NaN, -Infinity])
    assert.throws(() => traverseAsync(focused, step, { concurrency }), {
      message: "Hodos refused the input: InvalidConcurrency",
      cause: { code: "InvalidConcurrency" },
    });
  assert.deepEqual(called, []);
});

await test("sequence waits for promises that have started", async () => {
  const promises = map(focused, value => Promise.resolve(value + 1));
  const done = await sequenceAsync(promises);
  assert.equal(extract(done), 5);
  const bad = map(focused, value =>
    pause(20 - value).then(() => Promise.reject(new Error(String(value)))),
  );
  const [outcome] = await Promise.allSettled([sequenceAsync(bad)]);
  // The last entry fails first, and the result does not wait for the others.
  assert.equal(reasonOf(outcome), "Error: 6");
});

await test("sequence does not wait for promises that never end", async () => {
  const never = new Promise<number>(() => undefined);
  const refuse = () => Promise.reject<number>(new Error("bad"));
  const promises = map(focused, value =>
    value === 6 ? pause(5).then(refuse) : never,
  );
  const [outcome] = await Promise.allSettled([
    Promise.race([sequenceAsync(promises), pause(500)]),
  ]);
  assert.equal(reasonOf(outcome), "Error: bad");
});

await test("a limit of undefined is one call at a time", async () => {
  const { most } = await observe(good, { concurrency: undefined });
  assert.equal(most, 1);
});

await test("the largest whole number is a limit", async () => {
  const concurrency = Number.MAX_SAFE_INTEGER;
  const { outcome, most } = await observe(good, { concurrency });
  assert.equal(outcome.status, "fulfilled");
  assert.equal(most, 7);
});

await test("a tree of functions is started one by one", async () => {
  const started: Array<number> = [];
  const starts = map(focused, value => () => {
    started.push(value);
    return Promise.resolve(value);
  });
  assert.deepEqual(started, []);
  const done = await traverseAsync(starts, start => start());
  assert.deepEqual(stateOf(done), state);
  assert.deepEqual(
    started,
    oracle.rowsAt(state, "").map(([, value]) => value),
  );
});
