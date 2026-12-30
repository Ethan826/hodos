/** The shortest times of one Hodos call and of its plain version. */
export interface CallTimes {
  readonly hodos: number;
  readonly plain: number;
}

/** How many times as long as its plain version a Hodos call usually takes. */
export interface UsualRatio {
  readonly name: string;
  readonly usual: number;
}

/** The slowdown that the gate has to catch on every machine. */
export const caughtSlowdown = 5;

/**
 * A call fails when its ratio is more than this many times the usual one.
 * With every compiler of Node's JavaScript engine switched off, the ratios
 * of 1.0.1 were at most 2.1 times the usual ones. Another processor or
 * version of Node should change them less than that.
 */
export const slowdownLimit = 2.5;

/**
 * The share of the usual ratio that a call has to reach. A call five times
 * slower than one at this share is exactly at the limit. Below it, the gate
 * could miss such a slowdown, so it asks for a new usual ratio instead.
 */
export const lowestShare = slowdownLimit / caughtSlowdown;

/**
 * Divides the shortest time of the Hodos call by the shortest time of the
 * plain one. Other work on the machine can only make a time longer, so the
 * shortest of many times is the one with the least of it.
 */
export const ratioOf = (samples: ReadonlyArray<CallTimes>): number => {
  const hodos = samples.map(sample => sample.hodos);
  const plain = samples.map(sample => sample.plain);
  return Math.min(...hodos) / Math.min(...plain);
};

/**
 * Says what is wrong with the times of a call, or gives an empty list. A
 * ratio that is not a number, as when there are no samples, is refused.
 */
export const ratioFaults = (
  { name, usual }: UsualRatio,
  samples: ReadonlyArray<CallTimes>,
): ReadonlyArray<string> => {
  const ratio = ratioOf(samples);
  const observed = `${name}: ${ratio.toFixed(2)}, usually ${String(usual)}`;
  if (Number.isNaN(ratio)) return [observed + ". It has no usable times."];
  if (ratio > usual * slowdownLimit) return [observed + ". It became slower."];
  return ratio >= usual * lowestShare
    ? []
    : [observed + ". Set a lower usual ratio, or the gate misses slowdowns."];
};
