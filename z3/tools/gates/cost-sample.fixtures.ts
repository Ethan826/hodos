import assert from "node:assert/strict";
import { childOutput } from "./child-result.ts";
import type { Cost, Repetitions } from "./cost-measurement.fixtures.ts";
import { minimumCpu } from "./cost-measurement.fixtures.ts";

/** Lowest mean CPU microseconds per run and highest peak RSS in KiB. */
interface Growth {
  readonly cpu: number;
  readonly rss: number;
}

/** Measures a workload at one size with a fresh calibration. */
type Measure = (size: number) => Cost;

const timeout = 12_000;
/** How many times larger the second size is. */
const growthFactor = 16;
/**
 * Linear work takes about 16 times as long at the second size, and quadratic
 * work about 256 times. The limit is between the two, with room on each side
 * for the steps that an allocator or a compiler adds at one size.
 */
const cpuGrowthLimit = 100;
/**
 * The old limits allowed 3 times the peak memory at each of two doublings,
 * for a total of 9 times. A jump above 3 times within one doubling can now
 * pass if total growth stays at or below 9 times.
 */
const memoryGrowthLimit = 9;

/**
 * Reads a fresh process's cost report and verifies its repetition count.
 * Growth callers request calibration. Huge-input tests use a fixed count of 1.
 */
export const sampleCost = (
  fixture: string,
  arguments_: ReadonlyArray<string>,
  repetitions: Repetitions,
): Cost => {
  const output = childOutput(
    [fixture, ...arguments_, String(repetitions)],
    timeout,
  );
  const measured: unknown = JSON.parse(output);
  assert.ok(typeof measured === "object" && measured !== null);
  assert.ok("cpu" in measured && typeof measured.cpu === "number");
  assert.ok("rss" in measured && typeof measured.rss === "number");
  assert.ok(
    "repetitions" in measured
      && typeof measured.repetitions === "number"
      && Number.isSafeInteger(measured.repetitions)
      && measured.repetitions > 0,
    "invalid repetition count: " + output,
  );
  if (repetitions === "calibrate") {
    assert.ok(measured.cpu >= minimumCpu, "too few clock steps: " + output);
  } else {
    assert.equal(measured.repetitions, repetitions, output);
  }
  return {
    cpu: measured.cpu,
    rss: measured.rss,
    repetitions: measured.repetitions,
  };
};

/**
 * Visits a size and one 16 times larger, in order, on each of three rounds.
 * The caller calibrates each sample independently. For each size, reports the
 * lowest mean CPU time per run and the highest peak RSS across the samples.
 */
export const growthSamples = (size: number, measure: Measure) => {
  const largeSize = size * growthFactor;
  const round = () => ({
    small: measure(size),
    large: measure(largeSize),
  });
  const first = round();
  const second = round();
  const third = round();
  return {
    small: summarize([first.small, second.small, third.small]),
    large: summarize([first.large, second.large, third.large]),
  };
};

/**
 * Prints the summaries for the two sizes. At 16 times the input size, fails
 * above 100 times the CPU time per run or 9 times the peak RSS.
 */
export const checkGrowth = (
  workload: string,
  size: number,
  measure: Measure,
): void => {
  const { small, large } = growthSamples(size, measure);
  const observations = JSON.stringify({ workload, size, small, large });
  console.log(observations);
  assert.ok(large.cpu <= small.cpu * cpuGrowthLimit, observations);
  assert.ok(large.rss <= small.rss * memoryGrowthLimit, observations);
};

const meanCpuPerRun = ({ cpu, repetitions }: Cost): number => cpu / repetitions;
const peakMemory = ({ rss }: Cost): number => rss;

/**
 * Takes the lowest mean CPU time per run to limit the effect of a slow process.
 * Keeps the highest peak RSS even when that sample was slow.
 */
const summarize = (costs: readonly [Cost, Cost, Cost]): Growth => ({
  cpu: Math.min(...costs.map(meanCpuPerRun)),
  rss: Math.max(...costs.map(peakMemory)),
});
