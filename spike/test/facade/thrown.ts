import assert from "node:assert/strict";
import { attempt } from "../format/returns.ts";

/** The message and the cause of the plain Error that a call throws. */
export const thrownBy = (call: () => unknown) => {
  const outcome = attempt(call);
  assert.ok("failure" in outcome, "the call returned");
  const { failure } = outcome;
  assert.ok(typeof failure === "object" && failure !== null);
  assert.ok("message" in failure && "cause" in failure);
  assert.equal(Object.getPrototypeOf(failure), Error.prototype);
  return { message: failure.message, cause: failure.cause };
};
