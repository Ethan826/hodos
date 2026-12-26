/**
 * Checks the answers of the installed package. Run it in a project that has
 * `hodos-path`, `effect`, `fp-ts` and `neverthrow` installed, beside
 * `packed-answers.mjs`, which is `tools/gates/packed-answers.fixtures.ts`
 * without its types. Keep logic out of this file, because the lint and the type
 * checks do not read it.
 */
import { Effect } from "effect";
import * as main from "hodos-path";
import * as forEffect from "hodos-path/effect";
import * as forFpTs from "hodos-path/fp-ts";
import * as forNeverthrow from "hodos-path/neverthrow";
import { checkAnswers } from "./packed-answers.mjs";

const entries = { main, forEffect, forFpTs, forNeverthrow };
const lines = Effect.runSync(checkAnswers(entries));
console.log(lines.join("\n"));
