import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { repository } from "./lint-fixtures.ts";
import type { Repetitions } from "./cost-measurement.fixtures.ts";
import { growthSamples, sampleCost } from "./cost-sample.fixtures.ts";

/** Each sample measures a separate process, including peak RSS. */
const measure = (workload: string, size: number, repetitions: Repetitions) => {
  const fixture = join(repository, "tools/gates/win32-cost.fixtures.ts");
  return sampleCost(fixture, [workload, String(size)], repetitions);
};

/** The growth limits and fixed costs are those of posix-cost. */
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
  assert.ok(medium.cpu <= small.cpu * 3.5 + 20_000, observations);
  assert.ok(large.cpu <= medium.cpu * 3.5 + 20_000, observations);
  assert.ok(large.cpu <= small.cpu * 10 + 40_000, observations);
  assert.ok(medium.rss <= small.rss * 3, observations);
  assert.ok(large.rss <= medium.rss * 3, observations);
};

for (const workload of [
  "strict",
  "lenient",
  "holes",
  "join",
  "compare",
  "convert",
]) {
  await test("Windows " + workload + " costs grow with names", () => {
    checkGrowth(workload, 25_000);
  });
}

for (const workload of ["shares", "runs", "strictSeparators", "longPaths"]) {
  await test("Windows " + workload + " costs grow with UTF-16 units", () => {
    checkGrowth(workload, 1_048_576);
  });
}

await test("Windows scan growth is bounded on short large-run samples", () => {
  checkGrowth("backtracking", 8_000);
});

await test("Windows list growth is bounded on short many-name samples", () => {
  checkGrowth("copying", 6_000);
});
