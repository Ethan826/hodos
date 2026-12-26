import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { comparedCalls } from "./call-cost-calls.fixtures.ts";
import { childOutput } from "./child-result.ts";
import { repository } from "./lint-fixtures.ts";
import type { CallTimes } from "./time-ratio.fixtures.ts";
import { ratioFaults, ratioOf } from "./time-ratio.fixtures.ts";

const fixture = join(repository, "tools/gates/call-cost.fixtures.ts");
const timeout = 12_000;
/** Each process compiles the calls anew, so one odd compilation is no harm. */
const processes = 3;

const isCallTimes = (input: unknown): input is CallTimes =>
  typeof input === "object"
  && input !== null
  && "hodos" in input
  && typeof input.hodos === "number"
  && "plain" in input
  && typeof input.plain === "number";

/** Reads one round, which has the times of every call in the table's order. */
const readRound = (round: unknown): ReadonlyArray<CallTimes> => {
  assert.ok(Array.isArray(round) && round.every(isCallTimes));
  assert.equal(round.length, comparedCalls.length);
  return round;
};

/** Runs the calls in a fresh process and gives its rounds. */
const measure = (): ReadonlyArray<ReadonlyArray<CallTimes>> => {
  const output: unknown = JSON.parse(childOutput([fixture], timeout));
  assert.ok(Array.isArray(output));
  return output.map(readRound);
};

const rounds = Array.from({ length: processes }, measure).flat();

for (const [index, call] of comparedCalls.entries()) {
  await test(call.name + " keeps its speed beside plain code", () => {
    const samples = rounds.flatMap(round => round.slice(index, index + 1));
    const ratio = Number(ratioOf(samples).toFixed(2));
    console.log(JSON.stringify({ call: call.name, usual: call.usual, ratio }));
    assert.deepEqual(ratioFaults(call, samples), []);
  });
}
