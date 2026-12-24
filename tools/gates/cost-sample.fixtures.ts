import assert from "node:assert/strict";
import { childOutput } from "./child-result.ts";
import type { Cost, Repetitions } from "./cost-measurement.fixtures.ts";
import { minimumCpu } from "./cost-measurement.fixtures.ts";

const timeout = 12_000;
const largestMultiplier = 4;

/** Reads a fresh process's cost report and verifies its repetition count. */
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
 * Visits the three doubling sizes in order on each of three rounds. The
 * first sample calibrates the repetition count for the other eight.
 */
export const growthSamples = (
  size: number,
  measure: (size: number, repetitions: Repetitions) => Cost,
) => {
  const calibration = measure(size, "calibrate");
  const replay = (count: number) => {
    const sample = measure(count, calibration.repetitions);
    assert.equal(sample.repetitions, calibration.repetitions);
    return sample;
  };
  const round = (small: Cost) => ({
    small,
    medium: replay(size * 2),
    large: replay(size * largestMultiplier),
  });
  const first = round(calibration);
  const second = round(replay(size));
  const third = round(replay(size));
  return {
    small: summarize(first.small, second.small, third.small),
    medium: summarize(first.medium, second.medium, third.medium),
    large: summarize(first.large, second.large, third.large),
  };
};

/**
 * Keeps the fastest CPU time to limit the effect of an unusually slow
 * process, and the largest peak RSS to retain evidence of memory growth.
 */
const summarize = (first: Cost, second: Cost, third: Cost): Cost => {
  const fastestCpu = Math.min(first.cpu, second.cpu, third.cpu);
  const largestRss = Math.max(first.rss, second.rss, third.rss);
  return { cpu: fastestCpu, rss: largestRss, repetitions: first.repetitions };
};
