import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import {
  checkGrowth,
  growthSamples,
  sampleCost,
} from "./cost-sample.fixtures.ts";
import { repository } from "./lint-fixtures.ts";

const fixture = join(repository, "tools/gates/tree-cost.fixtures.ts");

/** The smaller number of entries. The larger one is 16 times as great. */
const size = 1_000;

const measure = (workload: string) => (count: number) =>
  sampleCost(fixture, [workload, String(count)], "calibrate");

for (const workload of ["makeTree", "unfold"]) {
  await test("a tree does not grow like a square for " + workload, () => {
    checkGrowth("tree " + workload, size, measure(workload));
  });
}

/**
 * A call that looks at every entry takes about 16 times as long at the larger
 * size, and one that does not takes about the same time.
 */
const steadyLimit = 4;

await test("a name is found in the same time in a folder of any size", () => {
  const { small, large } = growthSamples(size, measure("positionOf"));
  const observations = JSON.stringify({ size, small, large });
  console.log(observations);
  assert.ok(large.cpu <= small.cpu * steadyLimit, observations);
});
