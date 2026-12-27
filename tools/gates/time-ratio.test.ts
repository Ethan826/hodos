import assert from "node:assert/strict";
import { test } from "node:test";
import {
  caughtSlowdown,
  lowestShare,
  ratioFaults,
  ratioOf,
  slowdownLimit,
} from "./time-ratio.fixtures.ts";

const call = { name: "a call", usual: 4 };
const times = (hodos: number, plain: number) => ({ hodos, plain });

await test("the ratio compares the shortest time of each side", () => {
  const samples = [times(90, 2), times(8, 50), times(30, 30)];
  assert.equal(ratioOf(samples), 4);
});

await test("the usual ratio and small changes pass", () => {
  for (const share of [lowestShare, 0.8, 1, 1.5, slowdownLimit]) {
    const samples = [times(call.usual * share, 1)];
    assert.deepEqual(ratioFaults(call, samples), [], String(share));
  }
});

await test("a slower call is refused", () => {
  const samples = [times(call.usual * slowdownLimit * 1.01, 1)];
  assert.deepEqual(ratioFaults(call, samples), [
    "a call: 10.10, usually 4. It became slower.",
  ]);
});

await test("five times a ratio above the lower limit is refused", () => {
  for (const share of [lowestShare * 1.01, 1, slowdownLimit]) {
    const before = call.usual * share;
    assert.deepEqual(ratioFaults(call, [times(before, 1)]), []);
    const after = [times(before * caughtSlowdown, 1)];
    assert.equal(ratioFaults(call, after).length, 1, String(share));
  }
});

await test("a ratio too low to show a slowdown is refused", () => {
  const samples = [times(call.usual * lowestShare * 0.99, 1)];
  assert.deepEqual(ratioFaults(call, samples), [
    "a call: 1.98, usually 4. "
      + "Set a lower usual ratio, or the gate misses slowdowns.",
  ]);
});

await test("missing and empty times are refused", () => {
  for (const samples of [[], [times(0, 0)], [times(Number.NaN, 1)]]) {
    assert.deepEqual(ratioFaults(call, samples), [
      "a call: NaN, usually 4. It has no usable times.",
    ]);
  }
});
