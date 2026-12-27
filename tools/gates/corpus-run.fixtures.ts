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
 * to `stderr`, and the exit code is 1. With `record`, it first writes the
 * answers.
 */
export const runCorpus = (
  library: Library,
  folder: string,
  mode: "check" | "record",
): void => {
  const files = answersNow(library, unicodeVersion);
  const write = ({ name, content }: CorpusFile) => {
    writeFileSync(join(folder, name), content);
  };
  if (mode === "record") files.forEach(write);
  const problems = checkCorpus(files, readFrom(folder));
  const count = `${String(corpusSize)} texts, Unicode ${unicodeVersion}`;
  // A test that runs this shows what a failed process wrote to `stderr`.
  for (const problem of problems) console.error(problem);
  console.log(count);
  if (problems.length > 0) process.exitCode = 1;
};
