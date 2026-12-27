import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Library } from "./corpus-answers.fixtures.ts";
import type { CorpusFile } from "./corpus-files.fixtures.ts";
import {
  answersNow,
  checkCorpus,
  corpusSize,
} from "./corpus-files.fixtures.ts";

type CorpusMode = "check" | "record";

/** The version of Unicode that this runtime has, such as `17.0`. */
export const unicodeVersion = process.versions["unicode"] ?? "unknown";

/** The program that runs this, as one starts it. */
const runtimeName = process.versions["bun"] === undefined ? "node" : "bun";

/** Reads a file of the corpus from a folder, if it is there. */
export const readFrom =
  (folder: string) =>
  (name: string): string | undefined => {
    const file = join(folder, name);
    return existsSync(file) ? readFileSync(file, "utf8") : undefined;
  };

/**
 * Compares the answers of a library on this runtime with a recorded folder.
 * Prints the number of texts. If something differs, it also writes what differs
 * to `stderr` and sets exit code 1. An omitted mode checks the answers.
 * `record` writes the answers first. An unrecognized mode is reported with
 * exit code 1. `recording` is the command after the runtime name, for
 * example `runtime-corpus.ts record`.
 */
export const runCorpusCommand = (
  library: Library,
  folder: string,
  modeArgument: string | undefined,
  recording: string,
): void => {
  const mode = modeArgument ?? "check";
  if (mode === "check" || mode === "record") {
    runCorpus(library, folder, mode, recording);
  } else {
    reportUnknownMode(mode);
  }
};

const reportUnknownMode = (mode: string): void => {
  console.error(`Unknown corpus mode ${JSON.stringify(mode)}`);
  process.exitCode = 1;
};

const runCorpus = (
  library: Library,
  folder: string,
  mode: CorpusMode,
  recording: string,
): void => {
  const files = answersNow(library, unicodeVersion);
  const write = ({ name, content }: CorpusFile) => {
    writeFileSync(join(folder, name), content);
  };
  if (mode === "record") files.forEach(write);
  const problems = checkCorpus(
    files,
    readFrom(folder),
    `${runtimeName} ${recording}`,
  );
  const count = `${String(corpusSize)} texts, Unicode ${unicodeVersion}`;
  // A test that runs this shows what a failed process wrote to `stderr`.
  for (const problem of problems) console.error(problem);
  console.log(count);
  if (problems.length > 0) process.exitCode = 1;
};
