import { join } from "node:path";
import { test } from "node:test";
import { checkGrowth, sampleCost } from "./cost-sample.fixtures.ts";
import { repository } from "./lint-fixtures.ts";

const fixture = join(repository, "tools/gates/route-cost.fixtures.ts");

/** What grows, and its smaller size. The larger one is 16 times as great. */
const workloads = [
  ["repeats", 4_000],
  ["unknown", 4_000],
  ["ampersands", 43_690],
  ["equals", 43_690],
  ["pluses", 43_690],
  ["escapes", 43_690],
  ["broken", 43_690],
  ["fragment", 262_144],
  ["badItems", 4_000],
  ["names", 6_250],
  ["exact", 4_000],
  ["wideRead", 1_000],
  ["wideWrite", 1_000],
  ["write", 4_000],
  ["describe", 1_000],
  ["join", 1_000],
  ["choices", 1_000],
  ["pairs", 10_000],
  ["sentence", 43_690],
] satisfies Array<[string, number]>;

for (const [workload, size] of workloads) {
  await test("a route grows linearly for " + workload, () => {
    const measure = (count: number) =>
      sampleCost(fixture, [workload, String(count)], "calibrate");
    checkGrowth("route " + workload, size, measure);
  });
}
