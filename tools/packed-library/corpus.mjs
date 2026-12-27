/**
 * Compares the answers of the installed package with the recorded corpus. Run
 * it in a project that has `hodos-path` installed, beside `corpus-run.mjs`,
 * which `bun build --target node` makes from
 * `tools/gates/corpus-run.fixtures.ts`. The first argument is the folder
 * `tools/gates/runtime-corpus`. With `record` as the second one, it writes the
 * answers of this runtime there. Keep logic out of this file, because the lint
 * and the type checks do not read it.
 */
import * as library from "hodos-path";
import { runCorpus } from "./corpus-run.mjs";

runCorpus(library, process.argv[2], process.argv[3] ?? "check");
