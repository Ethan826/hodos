import assert from "node:assert/strict";
import { measureWork } from "./cost-measurement.fixtures.ts";

/** A call to measure, and the number that `read` has to give after it. */
export interface Work {
  readonly call: () => unknown;
  readonly read: () => unknown;
  readonly expected: number;
}

/** Checks one part of a result after the measurement, so it costs nothing. */
export const giving = <A>(
  call: () => A,
  readResult: (result: A) => number,
  expected: number,
): Work => {
  const kept: Array<A> = [];
  const keep = () => {
    kept[0] = call();
  };
  const read = () => {
    assert.equal(kept.length, 1);
    return kept.map(readResult)[0];
  };
  return { call: keep, read, expected };
};

/** Prepares the work for each name, and measures nothing yet. */
export type Workloads = Readonly<Record<string, () => Work>>;

/** What a fixture gets from its command line. */
export interface Request {
  readonly workload: string;
  readonly size: number;
  readonly repetitions: string | undefined;
}

/** Reads the workload, the size, and the number of repetitions. */
export const readRequest = (): Request => {
  const [workload = "", rawSize, repetitions] = process.argv.slice(2);
  const size = Number(rawSize);
  assert.ok(Number.isSafeInteger(size) && size > 0);
  return { workload, size, repetitions };
};

/** A steady call is too short for the clock, so one run makes many calls. */
const callsInRun = 1_000;
const makeMany = (call: () => unknown) => () => {
  for (let count = 0; count < callsInRun; count += 1) call();
};

/**
 * Measures the requested workload, checks its result, and prints the cost.
 * `growing` has calls that may take time in proportion to the size, and
 * `steady` has calls that take the same time, whatever the size.
 */
export const report = (
  { workload, repetitions }: Request,
  growing: Workloads,
  steady: Workloads,
): void => {
  const growingWork = growing[workload]?.();
  const steadyWork = steady[workload]?.();
  const chosen = growingWork ?? steadyWork;
  assert.ok(chosen !== undefined, "unknown workload " + workload);
  const run =
    steadyWork === undefined ? chosen.call : makeMany(steadyWork.call);
  const cost = measureWork(run, repetitions);
  assert.equal(chosen.read(), chosen.expected);
  console.log(JSON.stringify(cost));
};
