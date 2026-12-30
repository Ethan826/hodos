import * as fc from "fast-check";

/** The seed of every ordinary run, so that its cases never change. */
const fixedSeed = 20_261_227;

/** Reads a whole number from the environment, or gives the usual one. */
const numberFrom = (name: string, usual: number): number => {
  const text = process.env[name];
  if (text === undefined) return usual;
  if (!/^\d{1,9}$/u.test(text)) throw new Error(`${name} is no whole number`);
  return Number(text);
};

/**
 * The seed and the number of cases of the generated tests. `random-run.ts`
 * sets both variables. Without them, every run has the same cases.
 */
export const sample = {
  seed: numberFrom("HODOS_SEED", fixedSeed),
  numRuns: numberFrom("HODOS_RUNS", 100),
};

// Node runs this file before each test file when it is given to `--import`.
// fast-check would take a new seed for each run. A test with a seed or a
// number of cases of its own keeps them.
fc.configureGlobal(sample);
