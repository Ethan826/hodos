import assert from "node:assert/strict"
import { Result } from "effect"

/** Asserts normal return and makes the returned value available to a test. */
export const returns = <A>(call: () => A): A => {
  const outcome = Result.try(call)
  assert.ok("success" in outcome, "public function must return normally")
  return outcome.success
}
