import { join } from "node:path";
import { test } from "node:test";
import { repository } from "./lint-fixtures.ts";
import { checkGrowth, sampleCost } from "./cost-sample.fixtures.ts";

const growth = (workload: string, size: number) => {
  const fixture = join(repository, "tools/gates/win32-cost.fixtures.ts");
  const sample = (count: number) =>
    sampleCost(fixture, [workload, String(count)], "calibrate");
  checkGrowth(workload, size, sample);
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
    growth(workload, 6_250);
  });
}

for (const workload of ["shares", "runs", "longPaths"]) {
  await test("Windows " + workload + " costs grow with UTF-16 units", () => {
    growth(workload, 262_144);
  });
}

// This workload is the slowest. At the size of the others, one sample reached
// the time limit on a slow machine.
await test("Windows strictSeparators costs grow with UTF-16 units", () => {
  growth("strictSeparators", 131_072);
});

await test("Windows scan growth is bounded on short large-run samples", () => {
  growth("backtracking", 2_000);
});

await test("Windows list growth is bounded on short many-name samples", () => {
  growth("copying", 1_500);
});
