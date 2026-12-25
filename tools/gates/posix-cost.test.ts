import { join } from "node:path";
import { test } from "node:test";
import { repository } from "./lint-fixtures.ts";
import { checkGrowth, sampleCost } from "./cost-sample.fixtures.ts";

const growth = (workload: string, size: number) => {
  const fixture = join(repository, "tools/gates/posix-cost.fixtures.ts");
  const sample = (count: number) =>
    sampleCost(fixture, [workload, String(count)], "calibrate");
  checkGrowth(workload, size, sample);
};

await test("text costs grow with the number of names", () => {
  growth("names", 6_250);
});

await test("text costs grow with the number of UTF-16 units", () => {
  growth("units", 262_144);
});
