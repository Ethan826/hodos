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
import * as routes from "hodos-path/routes";
import * as effectRoutes from "hodos-path/effect/routes";
import * as fpTsRoutes from "hodos-path/fp-ts/routes";
import * as neverthrowRoutes from "hodos-path/neverthrow/routes";
import * as zippers from "hodos-path/zipper";
import * as effectZippers from "hodos-path/effect/zipper";
import * as fpTsZippers from "hodos-path/fp-ts/zipper";
import * as neverthrowZippers from "hodos-path/neverthrow/zipper";
import { checkAnswers } from "./packed-answers.mjs";

const libraries = { main, forEffect, forFpTs, forNeverthrow };
const routeEntries = { routes, effectRoutes, fpTsRoutes, neverthrowRoutes };
const zipperEntries = {
  zippers,
  effectZippers,
  fpTsZippers,
  neverthrowZippers,
};
const entries = { ...libraries, ...routeEntries, ...zipperEntries };
const lines = Effect.runSync(checkAnswers(entries));
console.log(lines.join("\n"));
