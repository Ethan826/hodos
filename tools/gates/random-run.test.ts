import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { TestContext } from "node:test";
import { test } from "node:test";
import { temporaryFolder } from "./disk-files.fixtures.ts";
import { repository } from "./lint-fixtures.ts";
import type { RandomRun } from "./random-run.fixtures.ts";
import { generatedTests, randomRun } from "./random-run.fixtures.ts";

/** A test file that adds the numbers it was given to `cases.txt`. */
const probe = (output: string) => `
import { appendFileSync } from "node:fs";
import { test } from "node:test";
import * as fc from ${JSON.stringify(import.meta.resolve("fast-check"))};
test("collects", () => {
  const cases = [];
  fc.assert(fc.property(fc.integer(), number => { cases.push(number); }));
  appendFileSync(${JSON.stringify(output)}, cases.join() + "\\n");
});
`;
const failing = `
import { test } from "node:test";
test("fails", () => { if (process.env.HODOS_SEED === "8") throw new Error(); });
`;

/** Runs one probe and gives the exit code, the prints and the cases. */
const observe = (
  context: TestContext,
  change: Partial<RandomRun>,
  code = probe,
) => {
  const folder = temporaryFolder(context);
  const output = join(folder, "cases.txt");
  const file = join(folder, "probe.test.mjs");
  writeFileSync(output, "");
  writeFileSync(file, code(output));
  const printed: Array<string> = [];
  const print = (line: string) => {
    printed.push(line);
    // The seed has to be there before any test starts.
    if (printed.length === 1) assert.equal(readFileSync(output, "utf8"), "");
  };
  const usual = { files: [file], seed: 7, rounds: 1, cases: 150, print };
  const status = randomRun({ ...usual, ...change });
  const rounds = readFileSync(output, "utf8").trim().split("\n");
  return { status, printed, rounds };
};

await test("a seed gives the same cases again, and another others", context => {
  const first = observe(context, {});
  assert.equal(first.status, 0);
  assert.deepEqual(first.printed, ["seed 7, 1 rounds"]);
  assert.equal(first.rounds.length, 1);
  assert.equal(first.rounds[0]?.split(",").length, 150);
  const more = observe(context, { rounds: 2 });
  assert.equal(more.rounds.length, 2);
  assert.equal(more.rounds[0], first.rounds[0]);
  assert.notEqual(more.rounds[1], first.rounds[0]);
  assert.deepEqual(observe(context, { seed: 8 }).rounds, [more.rounds[1]]);
});

await test("one round that fails gives 1 and its own seed", context => {
  const run = observe(context, { rounds: 3 }, () => failing);
  assert.equal(run.status, 1);
  const [first, report, last, ...others] = run.printed;
  assert.equal(first, "seed 7, 3 rounds");
  assert.match(report ?? "", /fails/u);
  assert.equal(last, "failed: node tools/gates/random-run.ts 8");
  assert.deepEqual(others, []);
});

await test("a failure shows what a test file wrote as an error", context => {
  const crash = () => 'console.error("why it stopped"); process.exit(3);';
  const { status, printed } = observe(context, {}, crash);
  assert.equal(status, 1);
  assert.match(printed.join("\n"), /why it stopped/u);
});

await test("Node's own error is shown when no test can start", context => {
  const files = [join(temporaryFolder(context), "missing.test.mjs")];
  const { status, printed } = observe(context, { files });
  assert.equal(status, 1);
  assert.match(printed.join("\n"), /missing\.test\.mjs/u);
});

await test("a run without tests is refused", context => {
  assert.throws(() => observe(context, { files: [] }), /nothing to run/u);
});

await test("the run has the laws, the readers and the disk", () => {
  const files = generatedTests().map(file => file.replaceAll("\\", "/"));
  for (const name of [
    "test/domain/compose.test.ts",
    "test/format/url-grammar.test.ts",
    "test/facade/adapters.test.ts",
    "tools/gates/disk-names.test.ts",
  ]) {
    assert.ok(files.includes(name), name);
  }
});

await test("the check gives every test file the fixed seed", () => {
  const text = readFileSync(join(repository, "package.json"), "utf8");
  const command = "node --import ./tools/gates/property-seed.ts --test ";
  assert.ok(text.includes(command));
});
