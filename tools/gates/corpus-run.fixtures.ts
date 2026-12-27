import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Library } from "./corpus-answers.fixtures.ts";
import type { CorpusFile } from "./corpus-files.fixtures.ts";
import {
  answersNow,
  checkCorpus,
  corpusSize,
} from "./corpus-files.fixtures.ts";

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
 * to `stderr` and sets exit code 1. `record` writes the answers first. Any
 * mode other than `check` or `record` exits with an error. `recording` is the
 * command after the runtime name, for example `runtime-corpus.ts record`.
 */
export const runCorpus = (
  library: Library,
  folder: string,
  mode: string,
  recording: string,
): void => {
  if (mode !== "check" && mode !== "record") {
    console.error(`Unknown corpus mode ${JSON.stringify(mode)}`);
    process.exitCode = 1;
    return;
  }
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
