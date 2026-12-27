import * as library from "../../src/facade/index.ts";
import { corpusFolder } from "./corpus-files.fixtures.ts";
import { runCorpusCommand } from "./corpus-run.fixtures.ts";

/**
 * Compares what the library says on this runtime with the recorded answers, or
 * records them. It runs on Node and on Bun. A test gives another folder:
 *
 *     node tools/gates/runtime-corpus.ts [check | record] [folder]
 */
const [mode, folder = corpusFolder] = process.argv.slice(2);
runCorpusCommand(library, folder, mode, "tools/gates/runtime-corpus.ts record");
