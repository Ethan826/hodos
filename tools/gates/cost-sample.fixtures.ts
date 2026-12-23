import assert from "node:assert/strict"
import { childOutput } from "./child-result.ts"
import type { Cost, Repetitions } from "./cost-measurement.fixtures.ts"
import { minimumCpu } from "./cost-measurement.fixtures.ts"

const timeout = 12_000
const largestMultiplier = 4
const samplesPerSize = 3

/** Reads a fresh process's cost report and verifies its repetition count. */
export const sampleCost = (
  fixture: string, arguments_: ReadonlyArray<string>, repetitions: Repetitions,
): Cost => {
  const output = childOutput([fixture, ...arguments_, String(repetitions)],
    timeout)
  const measured: unknown = JSON.parse(output)
  assert.ok(typeof measured === "object" && measured !== null)
  assert.ok("cpu" in measured && typeof measured.cpu === "number")
  assert.ok("rss" in measured && typeof measured.rss === "number")
  assert.ok("repetitions" in measured
    && typeof measured.repetitions === "number"
    && Number.isSafeInteger(measured.repetitions)
    && measured.repetitions > 0, "invalid repetition count: " + output)
  if (repetitions === "calibrate") {
    assert.ok(measured.cpu >= minimumCpu, "too few clock steps: " + output)
  } else {
    assert.equal(measured.repetitions, repetitions, output)
  }
  return { cpu: measured.cpu, rss: measured.rss,
    repetitions: measured.repetitions }
}

/**
 * Takes three fresh-process samples at each doubling size. Only the first
 * sample calibrates the repetition count, which all eight others replay.
 */
export const growthSamples = (
  size: number, measure: (size: number, repetitions: Repetitions) => Cost,
) => {
  const calibration = measure(size, "calibrate")
  const replay = (count: number) => {
    const sample = measure(count, calibration.repetitions)
    assert.equal(sample.repetitions, calibration.repetitions)
    return sample
  }
  const mediumSize = size * 2
  const largeSize = size * largestMultiplier
  const small = samplesAt(size, calibration, replay)
  const medium = samplesAt(mediumSize, replay(mediumSize), replay)
  const large = samplesAt(largeSize, replay(largeSize), replay)
  return { small, medium, large }
}

/**
 * Keeps the fastest CPU time to limit the effect of an unusually slow
 * process, and the largest peak RSS to retain evidence of memory growth.
 */
const samplesAt = (
  size: number, first: Cost, replay: (size: number) => Cost,
): Cost => {
  const measureAgain = () => replay(size)
  const others = Array.from({ length: samplesPerSize - 1 }, measureAgain)
  const samples = [first, ...others]
  const cpuOf = (sample: Cost) => sample.cpu
  const rssOf = (sample: Cost) => sample.rss
  const fastestCpu = Math.min(...samples.map(cpuOf))
  const largestRss = Math.max(...samples.map(rssOf))
  return { cpu: fastestCpu, rss: largestRss, repetitions: first.repetitions }
}
