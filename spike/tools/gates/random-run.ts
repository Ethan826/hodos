import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { generatedTests, randomRun } from "./random-run.fixtures.ts";

// node tools/gates/random-run.ts [seed]
//
// Runs the tests that generate their cases, with new cases. Without a seed it
// takes a new one. It prints the seed first, so that a failure can be repeated.

const [given = String(randomInt(900_000_000))] = process.argv.slice(2);
assert.match(given, /^\d{1,9}$/u, "the seed is a whole number below 10^9");
process.exitCode = randomRun({
  files: generatedTests(),
  seed: Number(given),
  rounds: 5,
  cases: 2_000,
  print: line => {
    console.log(line);
  },
});
