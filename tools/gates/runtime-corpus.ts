import * as library from "../../src/facade/index.ts";
import { corpusFolder } from "./corpus-files.fixtures.ts";
import { runCorpus } from "./corpus-run.fixtures.ts";

/**
 * Compares what the library says on this runtime with the recorded answers, or
 * records them. It runs on Node and on Bun. A test gives another folder:
 *
 *     node tools/gates/runtime-corpus.ts [check | record] [folder]
 */
const [mode = "check", folder = corpusFolder] = process.argv.slice(2);
runCorpus(library, folder, mode, "tools/gates/runtime-corpus.ts record");
