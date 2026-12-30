import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { Result, Schema } from "effect";
import { repository } from "./lint-fixtures.ts";
import { run } from "./package.fixtures.ts";

/** The most jobs that one push may run at once on the owner's account. */
const mostAtOnce = 6;

const Matrix = Schema.Struct({
  runner: Schema.Array(Schema.String),
  node: Schema.optionalKey(Schema.Array(Schema.String)),
  include: Schema.optionalKey(Schema.Array(Schema.Unknown)),
});

const Job = Schema.Struct({
  needs: Schema.optionalKey(Schema.String),
  if: Schema.optionalKey(Schema.String),
  strategy: Schema.optionalKey(
    Schema.Struct({
      "max-parallel": Schema.optionalKey(Schema.Number),
      matrix: Matrix,
    }),
  ),
  steps: Schema.Array(
    Schema.Struct({
      with: Schema.optionalKey(Schema.Record(Schema.String, Schema.Unknown)),
    }),
  ),
});
type Job = typeof Job.Type;

const Workflow = Schema.fromJsonString(
  Schema.Struct({ jobs: Schema.Record(Schema.String, Job) }),
);

/** Bun reads YAML, and Node does not. */
const printJson =
  "const text = await Bun.file(process.argv[1]).text();"
  + "console.log(JSON.stringify(Bun.YAML.parse(text)))";

const readJobs = () => {
  const file = join(repository, ".github/workflows/check.yml");
  const json = run("bun", ["--eval", printJson, file], repository);
  const read = Schema.decodeUnknownResult(Workflow)(json);
  assert.ok(Result.isSuccess(read));
  return read.success.jobs;
};

/** How many copies of a job can run at once. */
const copiesOf = ({ strategy }: Job): number => {
  if (strategy === undefined) return 1;
  const { runner, node, include } = strategy.matrix;
  const added = include?.length ?? 0;
  const copies = runner.length * (node?.length ?? 1) + added;
  return Math.min(copies, strategy["max-parallel"] ?? copies);
};

const jobs = readJobs();

await test("a push starts six jobs, and never more at once", () => {
  const first = Object.values(jobs).filter(({ needs }) => needs === undefined);
  const waiting = Object.values(jobs).filter(job => !first.includes(job));
  const copies = first.map(copiesOf);
  const sum = (left: number, right: number) => left + right;
  assert.equal(copies.reduce(sum, 0), mostAtOnce);
  // A job that waits takes the place of the one job that it waits for.
  const awaited = waiting.map(({ needs }) => needs);
  assert.equal(new Set(awaited).size, awaited.length);
  for (const job of waiting) {
    assert.ok(job.needs !== undefined);
    const before = jobs[job.needs];
    assert.ok(before !== undefined);
    assert.ok(copiesOf(job) <= copiesOf(before), job.needs);
  }
});

await test("the job on the oldest Node runs even after a failure", () => {
  const job = jobs["oldest-node"];
  assert.ok(job !== undefined);
  assert.equal(job.if, "${{ !cancelled() }}");
  const versions = job.steps.map(step => step.with?.["node-version"]);
  const isGiven = (version: unknown) => version !== undefined;
  assert.deepEqual(versions.filter(isGiven), ["22.0.0"]);
});
