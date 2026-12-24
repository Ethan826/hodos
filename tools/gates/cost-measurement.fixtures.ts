import assert from "node:assert/strict";

/** A sample's total CPU microseconds, peak RSS in KiB and repetition count. */
export interface Cost {
  readonly cpu: number;
  readonly rss: number;
  readonly repetitions: number;
}

/** Requests a measured repetition count, or a specific count for replay. */
export type Repetitions = "calibrate" | number;

/** The smallest sample spans about ten 16 ms Windows CPU clock steps. */
export const minimumCpu = 160_000;

/**
 * Measures one continuous interval of work, including every repetition.
 * The smallest size determines the count for the other sizes. The caller's
 * child-process time limit also bounds calibration if work fails to finish.
 */
export const measureWork = (
  work: () => void,
  requested: string | undefined,
): Cost => {
  const start = process.cpuUsage();
  const repetitions =
    requested === "calibrate"
      ? calibrate(work, start)
      : repeat(work, requested);
  return {
    cpu: cpuSince(start),
    rss: process.resourceUsage().maxRSS,
    repetitions,
  };
};

const cpuSince = (start: NodeJS.CpuUsage): number => {
  const { user, system } = process.cpuUsage(start);
  return user + system;
};

/** Includes the first run and every subsequent run in the measured count. */
const calibrate = (work: () => void, start: NodeJS.CpuUsage): number => {
  let repetitions = 0;
  do {
    work();
    repetitions += 1;
  } while (cpuSince(start) < minimumCpu);
  return repetitions;
};

/** Replays a positive decimal count exactly as reported by calibration. */
const repeat = (work: () => void, requested: string | undefined): number => {
  const expected = Number(requested);
  assert.ok(
    Number.isSafeInteger(expected)
      && expected > 0
      && String(expected) === requested,
    "invalid repetition count",
  );
  let repetitions = 0;
  while (repetitions < expected) {
    work();
    repetitions += 1;
  }
  return repetitions;
};
