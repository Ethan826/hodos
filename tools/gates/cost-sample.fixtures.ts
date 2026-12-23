import assert from "node:assert/strict"
import { childOutput } from "./child-result.ts"
import type { Cost, Repetitions } from "./cost-measurement.fixtures.ts"
import { minimumCpu } from "./cost-measurement.fixtures.ts"

const timeout = 12_000
const largestMultiplier = 4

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

/** Takes three samples at doubling sizes with the same repetition count. */
export const growthSamples = (
  size: number, measure: (size: number, repetitions: Repetitions) => Cost,
) => {
  const small = measure(size, "calibrate")
  const medium = measure(size * 2, small.repetitions)
  const large = measure(size * largestMultiplier, small.repetitions)
  assert.equal(medium.repetitions, small.repetitions)
  assert.equal(large.repetitions, small.repetitions)
  return { small, medium, large }
}
