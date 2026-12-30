import assert from "node:assert/strict";
import { test } from "node:test";
import type { Cost } from "./cost-measurement.fixtures.ts";
import { checkGrowth, growthSamples } from "./cost-sample.fixtures.ts";

const sizes = [10, 160];
const cpuPerUnit = 20_000;
const normalCost = {
  small: { cpu: 200_000, rss: 10_000 },
  large: { cpu: 3_200_000, rss: 10_000 },
};
const linearCost = (size: number) => ({ cpu: size * cpuPerUnit, rss: 10_000 });

/**
 * Imitates samples with different run counts at each size. The supplied cost
 * gives CPU microseconds per run and peak RSS in KiB for each attempt.
 */
const measurements = (
  costFor: (size: number, attempt: number) => Omit<Cost, "repetitions">,
) => {
  const calls: Array<number> = [];
  const measure = (size: number): Cost => {
    const sameSize = (calledSize: number) => calledSize === size;
    const attempt = calls.filter(sameSize).length + 1;
    calls.push(size);
    const repetitions = (size === 10 ? 7 : 2) * attempt;
    const { cpu, rss } = costFor(size, attempt);
    return { cpu: cpu * repetitions, rss, repetitions };
  };
  return { measure, calls };
};

await test("growth compares one run of each size, whatever the count", () => {
  const { measure } = measurements(linearCost);
  assert.deepEqual(growthSamples(10, measure), normalCost);
});

await test("one slow CPU sample at any size leaves growth unchanged", () => {
  for (const slowSize of sizes) {
    for (const slowAttempt of [1, 2, 3]) {
      const costFor = (size: number, attempt: number) => {
        const slow = size === slowSize && attempt === slowAttempt;
        return { cpu: size * cpuPerUnit + (slow ? 500_000 : 0), rss: 10_000 };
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

await test("the fastest run counts even when another sample is shorter", () => {
  const costFor = (size: number, attempt: number) => ({
    cpu: size * cpuPerUnit * (attempt === 3 ? 1 : 2),
    rss: 10_000,
  });
  const { measure } = measurements(costFor);
  const shortest = measure(10);
  measure(10);
  const fastest = measure(10);
  assert.ok(shortest.cpu < fastest.cpu);
  assert.deepEqual(
    growthSamples(10, measurements(costFor).measure),
    normalCost,
  );
});

await test("two slow CPU samples at a size leave growth unchanged", () => {
  for (const slowSize of sizes) {
    for (const goodAttempt of [1, 2, 3]) {
      const costFor = (size: number, attempt: number) => {
        const slow = size === slowSize && attempt !== goodAttempt;
        return { cpu: size * cpuPerUnit + (slow ? 500_000 : 0), rss: 10_000 };
      };
      const { measure } = measurements(costFor);
      assert.deepEqual(
        growthSamples(10, measure),
        normalCost,
        JSON.stringify({ slowSize, goodAttempt }),
      );
    }
  }
});

await test("three slow CPU samples at a size raise its measured cost", () => {
  for (const slowSize of sizes) {
    const costFor = (size: number, attempt: number) => {
      const extra = size === slowSize ? (4 - attempt) * 100_000 : 0;
      return { cpu: size * cpuPerUnit + extra, rss: 10_000 };
    };
    const { measure } = measurements(costFor);
    const { small, large } = growthSamples(10, measure);
    const expected = {
      small: slowSize === 10 ? 300_000 : 200_000,
      large: slowSize === 160 ? 3_300_000 : 3_200_000,
    };
    assert.deepEqual(
      { small: small.cpu, large: large.cpu },
      expected,
      `size ${String(slowSize)}`,
    );
  }
});

await test("growth keeps peak memory even from a slower CPU sample", () => {
  for (const peakAttempt of [1, 2, 3]) {
    const costFor = (size: number, attempt: number) => {
      const peak = attempt === peakAttempt;
      return {
        cpu: size * cpuPerUnit + (peak ? 500_000 : 0),
        rss: peak ? size * 1_000 + 10_000 : 10_000,
      };
    };
    const { measure } = measurements(costFor);
    const { small, large } = growthSamples(10, measure);
    assert.deepEqual(
      { small: small.rss, large: large.rss },
      { small: 20_000, large: 170_000 },
      JSON.stringify({ peakAttempt }),
    );
  }
});

await test("four consecutive slow samples leave CPU growth unchanged", () => {
  for (const firstSlowSample of [1, 2, 3]) {
    let sample = 0;
    const costFor = (size: number) => {
      sample += 1;
      const slow = sample >= firstSlowSample && sample < firstSlowSample + 4;
      return { cpu: size * (slow ? 50_000 : cpuPerUnit), rss: 10_000 };
    };
    const { measure } = measurements(costFor);
    assert.deepEqual(
      growthSamples(10, measure),
      normalCost,
      JSON.stringify({ firstSlowSample }),
    );
  }
});

await test("growth takes six samples, the sizes in turn", () => {
  const { measure, calls } = measurements(linearCost);
  growthSamples(10, measure);
  assert.deepEqual(calls, [...sizes, ...sizes, ...sizes]);
});

/** One extra microsecond or KiB can push the large sample over its limit. */
const smallCost = { cpu: 1_000_000, rss: 1_000_000 };
const grows = (cpu: number, rss: number) => () => {
  const costFor = (size: number) => (size === 10 ? smallCost : { cpu, rss });
  checkGrowth("imitated", 10, measurements(costFor).measure);
};
const refusal = { name: "AssertionError" };

await test("the limits admit linear work and refuse quadratic work", () => {
  assert.doesNotThrow(grows(16_000_000, 1_000_000));
  assert.throws(grows(256_000_000, 1_000_000), refusal);
});

await test("growth limits are 100 for CPU time and 9 for memory", () => {
  assert.doesNotThrow(grows(100_000_000, 9_000_000));
  assert.throws(grows(100_000_001, 9_000_000), refusal);
  assert.throws(grows(100_000_000, 9_000_001), refusal);
});
