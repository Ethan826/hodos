import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { join } from "node:path"
import { test } from "node:test"
import { repository } from "./lint-fixtures.ts"

interface Cost {
  readonly cpu: number
  readonly rss: number
}

/** Each sample measures a separate process, including peak RSS. */
const measure = (workload: string, size: number): Cost => {
  const fixture = join(repository, "tools/gates/win32-cost.fixtures.ts")
  const child = spawnSync(process.execPath, [fixture, workload, String(size)],
    { encoding: "utf8", timeout: 12_000 })
  assert.equal(child.status, 0, child.stderr)
  const measured: unknown = JSON.parse(child.stdout)
  assert.ok(typeof measured === "object" && measured !== null)
  assert.ok("cpu" in measured && typeof measured.cpu === "number")
  assert.ok("rss" in measured && typeof measured.rss === "number")
  return { cpu: measured.cpu, rss: measured.rss }
}

/** The growth limits and fixed costs are those of posix-cost. */
const checkGrowth = (workload: string, size: number) => {
  const sizes = [size, size * 2, size * 4]
  const read = (count: number) => measure(workload, count)
  const [small, medium, large] = sizes.map(read)
  assert.ok(small !== undefined && medium !== undefined && large !== undefined)
  const observations = JSON.stringify({ workload, sizes, small, medium, large })
  console.log(observations)
  assert.ok(medium.cpu <= small.cpu * 3.5 + 20_000, observations)
  assert.ok(large.cpu <= medium.cpu * 3.5 + 20_000, observations)
  assert.ok(large.cpu <= small.cpu * 10 + 40_000, observations)
  assert.ok(medium.rss <= small.rss * 3, observations)
  assert.ok(large.rss <= medium.rss * 3, observations)
}

for (const workload of ["strict", "lenient", "holes", "join", "compare",
  "convert"]) {
  await test("Windows " + workload + " costs grow with names", () => {
    checkGrowth(workload, 25_000)
  })
}

for (const workload of ["shares", "runs", "strictSeparators", "longPaths"]) {
  await test("Windows " + workload + " costs grow with UTF-16 units", () => {
    checkGrowth(workload, 1_048_576)
  })
}

await test("Windows scan growth is bounded on short large-run samples", () => {
  checkGrowth("backtracking", 8_000)
})

await test("Windows list growth is bounded on short many-name samples", () => {
  checkGrowth("copying", 6_000)
})
