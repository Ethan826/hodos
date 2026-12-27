import * as library from "../../src/facade/index.ts";
import { corpusFolder } from "./corpus-files.fixtures.ts";
import { runCorpus } from "./corpus-run.fixtures.ts";

/**
 * Compares what the library says on this runtime with the recorded answers, or
 * records them with the argument `record`. It runs on Node and on Bun:
 *
 *     node tools/gates/runtime-corpus.ts
 *     bun tools/gates/runtime-corpus.ts
 */
const mode = process.argv.includes("record") ? "record" : "check";
runCorpus(library, corpusFolder, mode);
