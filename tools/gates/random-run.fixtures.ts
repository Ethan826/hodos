import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { repository } from "./lint-fixtures.ts";

/** What one run of the generated tests needs. */
export interface RandomRun {
  readonly files: ReadonlyArray<string>;
  /** The first seed. Later rounds count up and wrap to zero at one billion. */
  readonly seed: number;
  readonly rounds: number;
  /** The number of cases of each test that does not choose its own number. */
  readonly cases: number;
  readonly print: (line: string) => void;
}

const generates = /from "fast-check"|law-suite\.ts"/u;
const diskTest = "tools/gates/disk-names.test.ts";

/** The tests that generate their cases, found by what they import. */
export const generatedTests = (): ReadonlyArray<string> => {
  const inTests = readdirSync(join(repository, "test"), { recursive: true });
  const isGenerated = (file: string) =>
    file.endsWith(".test.ts")
    && generates.test(readFileSync(join(repository, "test", file), "utf8"));
  const inFolder = (file: string) => join("test", file);
  const found = inTests.map(String).filter(isGenerated).map(inFolder);
  assert.ok(found.length >= 14, `only ${String(found.length)} files`);
  return [...found.sort(), diskTest];
};

/** Without the mark of a test's own process, Node runs the files as usual. */
const environment = (seed: number, cases: number): NodeJS.ProcessEnv => ({
  ...process.env,
  NODE_TEST_CONTEXT: undefined,
  HODOS_SEED: String(seed),
  HODOS_RUNS: String(cases),
});

const seedModule = new URL("./property-seed.ts", import.meta.url).href;
const seedLimit = 1_000_000_000;
const outputLimit = 2 ** 28;

/**
 * Prints the seed, then runs the tests once for each round, and gives the exit
 * code: 0 when every round passed, and 1 otherwise. A round that fails prints
 * its report and the command that repeats it.
 */
export const randomRun = (run: RandomRun): 0 | 1 => {
  const { files, seed, rounds, cases, print } = run;
  print(`seed ${String(seed)}, ${String(rounds)} rounds`);
  assert.ok(files.length > 0 && rounds > 0, "nothing to run");
  const passes = (_: unknown, round: number): boolean => {
    const own = (seed + round) % seedLimit;
    const arguments_ = ["--import", seedModule, "--test", ...files];
    const { status, stdout, stderr } = spawnSync(process.execPath, arguments_, {
      cwd: repository,
      env: environment(own, cases),
      encoding: "utf8",
      maxBuffer: outputLimit,
    });
    if (status === 0) return true;
    // Node writes its own errors, such as a missing file, to `stderr`.
    print(stdout + stderr);
    print(`failed: node tools/gates/random-run.ts ${String(own)}`);
    return false;
  };
  return Array.from({ length: rounds }, passes).every(Boolean) ? 0 : 1;
};
