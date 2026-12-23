import assert from "node:assert/strict"
import { join } from "node:path"
import { test } from "node:test"
import { childOutput } from "./child-result.ts"
import { repository } from "./lint-fixtures.ts"

const measure = (operation: string, workload: string, size: number) => {
  const fixture = join(repository, "tools/gates/url-cost.fixtures.ts")
  const output = childOutput(
    [fixture, operation, workload, String(size)], 12_000,
  )
  const measured: unknown = JSON.parse(output)
  assert.ok(typeof measured === "object" && measured !== null)
  assert.ok("cpu" in measured && typeof measured.cpu === "number")
  assert.ok("rss" in measured && typeof measured.rss === "number")
  return { cpu: measured.cpu, rss: measured.rss }
}

const growth = (operation: string, workload: string, size: number) => {
  const sample = (count: number) => measure(operation, workload, count)
  const [small, medium, large] = [size, size * 2, size * 4].map(sample)
  assert.ok(small !== undefined && medium !== undefined && large !== undefined)
  const observations = JSON.stringify({
    operation, workload, size, small, medium, large,
  })
  console.log(observations)
  assert.ok(medium.cpu <= small.cpu * 3.5 + 20_000, observations)
  assert.ok(large.cpu <= medium.cpu * 3.5 + 20_000, observations)
  assert.ok(large.cpu <= small.cpu * 10 + 40_000, observations)
  assert.ok(medium.rss <= small.rss * 3, observations)
  assert.ok(large.rss <= medium.rss * 3, observations)
}

for (const operation of ["render", "parse", "parseLenient"]) {
  for (const workload of ["names", "plain", "encoded"]) {
    await test(operation + " grows linearly for " + workload, () => {
      const size = workload === "names" ? 25_000 :
        workload === "plain" ? 1_048_576 : 174_762
      growth(operation, workload, size)
    })
  }
}
for (const operation of ["parse", "parseLenient"]) {
  for (const workload of ["percent", "slashes", "dots", "partial", "late"]) {
    await test(operation + " refusal grows linearly for " + workload, () => {
      growth(operation, workload, 174_762)
    })
  }
  await test(operation + " scans dot runs without backtracking", () => {
    growth(operation, "dots", 8_000)
  })
  await test(operation + " reads many names without per-name copying", () => {
    growth(operation, "names", 6_000)
  })
  for (const [workload, size] of [
    ["plain", 16_777_216], ["plainBad", 16_777_216],
    ["encoded", 5_592_405], ["late", 5_592_405],
  ] satisfies Array<[string, number]>) {
    await test(operation + " returns on a huge " + workload, () => {
      measure(operation, workload, size)
    })
  }
}
await test("lenient needless escapes grow linearly", () => {
  growth("parseLenient", "needless", 349_525)
})
