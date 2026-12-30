import { join } from "node:path";
import { test } from "node:test";
import type { Repetitions } from "./cost-measurement.fixtures.ts";
import { checkGrowth, sampleCost } from "./cost-sample.fixtures.ts";
import { repository } from "./lint-fixtures.ts";

const measure = (
  operation: string,
  workload: string,
  size: number,
  repetitions: Repetitions,
) => {
  const fixture = join(repository, "tools/gates/url-cost.fixtures.ts");
  return sampleCost(fixture, [operation, workload, String(size)], repetitions);
};

const growth = (operation: string, workload: string, size: number) => {
  const sample = (count: number) =>
    measure(operation, workload, count, "calibrate");
  checkGrowth(`${operation} ${workload}`, size, sample);
};

for (const operation of ["render", "parse", "parseLenient"]) {
  for (const [workload, size] of [
    ["names", 6_250],
    ["plain", 262_144],
    ["encoded", 43_690],
  ] satisfies Array<[string, number]>) {
    await test(operation + " grows linearly for " + workload, () => {
      growth(operation, workload, size);
    });
  }
}
for (const operation of ["parse", "parseLenient"]) {
  for (const workload of ["percent", "slashes", "dots", "partial", "late"]) {
    await test(operation + " refusal grows linearly for " + workload, () => {
      growth(operation, workload, 43_690);
    });
  }
  await test(operation + " scans dot runs without backtracking", () => {
    // Short dot runs let quadratic scans finish within the 12-second sample
    // timeout so the growth limit can reject them.
    growth(operation, "dots", 2_000);
  });
  await test(operation + " reads many names without per-name copying", () => {
    // A short name list lets quadratic copying finish within the 12-second
    // sample timeout so the growth limit can reject it. Do not start smaller:
    // from 1,500 names, quadratic copying grew only 65 to 161 times.
    growth(operation, "names", 3_000);
  });
  for (const [workload, size] of [
    ["plain", 16_777_216],
    ["plainBad", 16_777_216],
    ["encoded", 5_592_405],
    ["late", 5_592_405],
  ] satisfies Array<[string, number]>) {
    await test(operation + " returns on a huge " + workload, () => {
      measure(operation, workload, size, 1);
    });
  }
}
await test("lenient needless escapes grow linearly", () => {
  growth("parseLenient", "needless", 87_381);
});
