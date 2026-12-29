import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import {
  checkGrowth,
  growthSamples,
  sampleCost,
} from "./cost-sample.fixtures.ts";
import { repository } from "./lint-fixtures.ts";

const fixture = join(repository, "tools/gates/zipper-cost.fixtures.ts");

/** The smaller number of entries. The larger one is 16 times as great. */
const size = 1_000;

const measure = (workload: string) => (count: number) =>
  sampleCost(fixture, [workload, String(count)], "calibrate");

const growing = [
  "tree",
  "insert",
  "remove",
  "upAfterEdit",
  "upAfterRename",
  "follow",
  "segments",
  "root",
  "extendWide",
  "extendDeep",
  "mapWide",
  "traverseWide",
  "traverseDeep",
  "traverseEither",
];

for (const workload of growing) {
  await test("a zipper grows linearly for " + workload, () => {
    checkGrowth("zipper " + workload, size, measure(workload));
  });
}

/**
 * A call that looks at every entry takes about 16 times as long at the larger
 * size, and one that does not takes about the same time.
 */
const steadyLimit = 4;

for (const workload of ["down", "upUnchanged", "edit", "rename"]) {
  await test("a zipper takes the same time for " + workload, () => {
    const { small, large } = growthSamples(size, measure(workload));
    const observations = JSON.stringify({ workload, size, small, large });
    console.log(observations);
    assert.ok(large.cpu <= small.cpu * steadyLimit, observations);
  });
}
