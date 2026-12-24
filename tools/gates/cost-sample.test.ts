import assert from "node:assert/strict";
import { test } from "node:test";
import type { Cost, Repetitions } from "./cost-measurement.fixtures.ts";
import { growthSamples } from "./cost-sample.fixtures.ts";

const sizes = [10, 20, 40];
const normalCost = {
  small: { cpu: 200_000, rss: 10_000, repetitions: 7 },
  medium: { cpu: 400_000, rss: 10_000, repetitions: 7 },
  large: { cpu: 800_000, rss: 10_000, repetitions: 7 },
};

const measurements = (
  costFor: (size: number, attempt: number) => Omit<Cost, "repetitions">,
) => {
  const calls: Array<{
    readonly size: number;
    readonly repetitions: Repetitions;
  }> = [];
  const measure = (size: number, repetitions: Repetitions): Cost => {
    const sameSize = (call: { readonly size: number }) => call.size === size;
    const attempt = calls.filter(sameSize).length + 1;
    calls.push({ size, repetitions });
    return {
      ...costFor(size, attempt),
      repetitions: repetitions === "calibrate" ? 7 : repetitions,
    };
  };
  return { measure, calls };
};

await test("one slow CPU sample at any size leaves growth unchanged", () => {
  for (const slowSize of sizes) {
    for (const slowAttempt of [1, 2, 3]) {
      const costFor = (size: number, attempt: number) => {
        const slow = size === slowSize && attempt === slowAttempt;
        return { cpu: size * 20_000 + (slow ? 500_000 : 0), rss: 10_000 };
      };
      const { measure } = measurements(costFor);
      assert.deepEqual(
        growthSamples(10, measure),
        normalCost,
        JSON.stringify({ slowSize, slowAttempt }),
      );
    }
  }
});

await test("three slow CPU samples at a size raise its measured cost", () => {
  for (const slowSize of sizes) {
    const costFor = (size: number, attempt: number) => {
      const extra = size === slowSize ? (4 - attempt) * 100_000 : 0;
      return { cpu: size * 20_000 + extra, rss: 10_000 };
    };
    const { measure } = measurements(costFor);
    const actual = growthSamples(10, measure);
    const expected = {
      small: slowSize === 10 ? 300_000 : 200_000,
      medium: slowSize === 20 ? 500_000 : 400_000,
      large: slowSize === 40 ? 900_000 : 800_000,
    };
    assert.deepEqual(
      {
        small: actual.small.cpu,
        medium: actual.medium.cpu,
        large: actual.large.cpu,
      },
      expected,
      JSON.stringify({ slowSize }),
    );
  }
});

await test("growth keeps peak memory even from a slower CPU sample", () => {
  for (const peakAttempt of [1, 2, 3]) {
    const costFor = (size: number, attempt: number) => {
      const peak = attempt === peakAttempt;
      return {
        cpu: size * 20_000 + (peak ? 500_000 : 0),
        rss: peak ? size * 1_000 + 10_000 : 10_000,
      };
    };
    const { measure } = measurements(costFor);
    const actual = growthSamples(10, measure);
    assert.deepEqual(
      {
        small: actual.small.rss,
        medium: actual.medium.rss,
        large: actual.large.rss,
      },
      { small: 20_000, medium: 30_000, large: 50_000 },
      JSON.stringify({ peakAttempt }),
    );
  }
});

await test("six consecutive slow samples leave CPU growth unchanged", () => {
  for (const firstSlowSample of [1, 2, 3, 4]) {
    let sample = 0;
    const costFor = (size: number) => {
      sample += 1;
      const slow = sample >= firstSlowSample && sample < firstSlowSample + 6;
      return { cpu: size * (slow ? 50_000 : 20_000), rss: 10_000 };
    };
    const { measure } = measurements(costFor);
    assert.deepEqual(
      growthSamples(10, measure),
      normalCost,
      JSON.stringify({ firstSlowSample }),
    );
  }
});

await test("growth takes nine samples with one calibration", () => {
  const costFor = (size: number) => ({ cpu: size * 20_000, rss: 10_000 });
  const { measure, calls } = measurements(costFor);
  assert.deepEqual(growthSamples(10, measure), normalCost);
  assert.deepEqual(calls, [
    { size: 10, repetitions: "calibrate" },
    { size: 20, repetitions: 7 },
    { size: 40, repetitions: 7 },
    { size: 10, repetitions: 7 },
    { size: 20, repetitions: 7 },
    { size: 40, repetitions: 7 },
    { size: 10, repetitions: 7 },
    { size: 20, repetitions: 7 },
    { size: 40, repetitions: 7 },
  ]);
});
