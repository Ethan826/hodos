import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import type { SpawnSyncReturns } from "node:child_process";

/** The preload classifies an uncaught exception using its actual type. */
const reporter = new URL("./child-reporter.ts", import.meta.url).href;

/** Runs a fresh Node process and distinguishes each way it may end. */
export const childOutput = (
  arguments_: ReadonlyArray<string>,
  timeout: number,
): string => {
  const child = spawnSync(
    process.execPath,
    ["--import", reporter, ...arguments_],
    { encoding: "utf8", timeout },
  );
  return endedChildOutput(child);
};

/** Reports the outcome of a completed child process. */
export const endedChildOutput = (child: SpawnSyncReturns<string>): string => {
  if (child.error !== undefined) {
    if ("code" in child.error && child.error.code === "ETIMEDOUT") {
      throw new Error("child time limit", { cause: child.error });
    }
    throw new Error("child process error", { cause: child.error });
  }
  if (child.signal !== null) {
    throw new Error("child signal " + child.signal + "\n" + child.stderr);
  }
  if (child.status === 0) return child.stdout;
  if (child.stderr.split("\n").includes("child assertion")) {
    assert.fail("child failed assertion\n" + child.stderr);
  }
  throw new Error(
    "child exception or exit " + String(child.status) + "\n" + child.stderr,
  );
};
