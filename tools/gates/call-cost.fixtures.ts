import assert from "node:assert/strict";
import { comparedCalls } from "./call-cost-calls.fixtures.ts";
import type { ComparedCall } from "./call-cost-calls.fixtures.ts";
import type { CallTimes } from "./time-ratio.fixtures.ts";

/** One side of a comparison, with its number of runs in a short slice. */
interface Timed {
  readonly work: () => unknown;
  readonly repetitions: number;
}

/** Enough work, in milliseconds, for Node to optimize a call. */
const warmTime = 16;
/** A slice takes about a millisecond, so many slices run undisturbed. */
const slicesInWarmTime = 16;
/** How many times each side runs its slice, taking turns with the others. */
const rounds = 25;

let lastResult: unknown;

/** Keeps each result, so that Node cannot leave out the work. */
const timeOf = ({ work, repetitions }: Timed): number => {
  const start = performance.now();
  for (let count = 0; count < repetitions; count += 1) lastResult = work();
  return performance.now() - start;
};

/** Doubles the runs until they take the warm time, then cuts a slice. */
const warm = (work: () => unknown): Timed => {
  let repetitions = 1;
  while (timeOf({ work, repetitions }) < warmTime) repetitions *= 2;
  return { work, repetitions: Math.ceil(repetitions / slicesInWarmTime) };
};

const timePerRun = (timed: Timed): number => timeOf(timed) / timed.repetitions;

const warmBoth = ({ hodos, plain }: ComparedCall) => ({
  hodos: warm(hodos),
  plain: warm(plain),
});

/** Times the two sides of every call once, one straight after the other. */
const round = (): ReadonlyArray<CallTimes> => {
  const timeBoth = ({ hodos, plain }: ReturnType<typeof warmBoth>) => ({
    plain: timePerRun(plain),
    hodos: timePerRun(hodos),
  });
  return warmed.map(timeBoth);
};

const warmed = comparedCalls.map(warmBoth);
const measured = Array.from({ length: rounds }, round);
console.log(JSON.stringify(measured));
assert.notEqual(lastResult, undefined);
