import assert from "node:assert/strict"
import { test } from "node:test"
import { childOutput } from "./child-result.ts"

await test("child result reports a successful process result", () => {
  assert.equal(childOutput(["-e", 'console.log("result")'], 12_000),
    "result\n")
})

await test("child result preserves assertion failures as assertions", () => {
  assert.throws(() => childOutput(
    ["-e", 'require("node:assert/strict").fail("fixture")'], 12_000,
  ), { name: "AssertionError", message: /child failed assertion/u })
})

await test("child result reports other exceptions separately", () => {
  assert.throws(() => childOutput(
    ["-e", 'throw new Error("AssertionError [ERR_ASSERTION]")'], 12_000,
  ), { name: "Error", message: /child exception/u })
})

await test("child result reports a signal", () => {
  assert.throws(() => childOutput(
    ["-e", 'process.kill(process.pid, "SIGTERM")'], 12_000,
  ), { name: "Error", message: /child signal SIGTERM/u })
})

await test("child result reports a time limit", () => {
  assert.throws(() => childOutput(
    ["-e", "setInterval(() => {}, 1000)"], 1000,
  ), { name: "Error", message: /child time limit/u })
})
