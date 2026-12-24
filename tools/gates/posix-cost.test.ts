import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { repository } from "./lint-fixtures.ts";
import type { Repetitions } from "./cost-measurement.fixtures.ts";
import { growthSamples, sampleCost } from "./cost-sample.fixtures.ts";

/** A fresh process measures only one size, including its peak RSS. */
const measure = (workload: string, size: number, repetitions: Repetitions) => {
  const fixture = join(repository, "tools/gates/posix-cost.fixtures.ts");
  return sampleCost(fixture, [workload, String(size)], repetitions);
};

/** CPU is in microseconds and maximum RSS in KiB, as reported by Node. */
const checkGrowth = (workload: string, size: number) => {
  const sizes = [size, size * 2, size * 4];
  const read = (count: number, repetitions: Repetitions) =>
    measure(workload, count, repetitions);
  const { small, medium, large } = growthSamples(size, read);
  const observations = JSON.stringify({
    workload,
    sizes,
    small,
    medium,
    large,
  });
  console.log(observations);
  // Allow fixed startup, allocator and collection costs. A quadratic
  // algorithm grows by sixteen across the fourfold increase in input.
  assert.ok(medium.cpu <= small.cpu * 3.5 + 20_000, observations);
  assert.ok(large.cpu <= medium.cpu * 3.5 + 20_000, observations);
  assert.ok(large.cpu <= small.cpu * 10 + 40_000, observations);
  assert.ok(medium.rss <= small.rss * 3, observations);
  assert.ok(large.rss <= medium.rss * 3, observations);
};

await test("text costs grow with the number of names", () => {
  checkGrowth("names", 25_000);
});

await test("text costs grow with the number of UTF-16 units", () => {
  checkGrowth("units", 1_048_576);
});
