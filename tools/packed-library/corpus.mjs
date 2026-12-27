/**
 * Compares the answers of the installed package with the recorded corpus. Run
 * it in a project that has `hodos-path` installed, beside `corpus-run.mjs`,
 * which `bun build --target node` makes from
 * `tools/gates/corpus-run.fixtures.ts`. The first argument is the folder
 * `tools/gates/runtime-corpus`. With `record` as the second one, it writes the
 * answers of this runtime there. The shared runner checks the mode and
 * compares the answers for both entry points.
 */
import * as library from "hodos-path";
import { runCorpus } from "./corpus-run.mjs";

const [folder, mode = "check"] = process.argv.slice(2);
runCorpus(library, folder, mode, `corpus.mjs ${folder} record`);
