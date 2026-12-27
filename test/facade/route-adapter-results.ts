import assert from "node:assert/strict";
import { pipe } from "effect";
import * as forEffect from "../../src/facade/effect/routes/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/routes/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/routes/index.ts";
import * as main from "../../src/facade/routes/index.ts";
import { untyped } from "../format/returns.ts";
import {
  fromEffect,
  fromFpTs,
  fromMain,
  fromNeverthrow,
} from "./adapter-results.ts";

/** The functions that each adapter writes for its library, and the safe one. */
export const readers = [
  ["parse", "safeParse"],
  ["parseLenient", "safeParseLenient"],
] as const;
export const writers = [
  ["render", "safeRender"],
  ["renderUrl", "safeRenderUrl"],
] as const;
export const pairs = [...readers, ...writers];

/**
 * Writes `_tag` in place of every `code`. It changes the JSON text and shares
 * nothing with the library. A `"code":` inside a value has escaped quotes in
 * JSON, so it stays.
 */
export const retagged = (failure: unknown): unknown =>
  JSON.parse(JSON.stringify(failure).replaceAll('"code":', '"_tag":'));

const isObject = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

const answerOf = (read: (result: object) => object, result: unknown) => {
  assert.ok(isObject(result));
  return read(result);
};

const isResult = (value: unknown): value is main.SafeResult<unknown, unknown> =>
  isObject(value) && "success" in value;

/**
 * Checks that the three adapters answer a call as the main entry does, with
 * `_tag` in Effect and fp-ts. Gives the answer of the main entry.
 */
export const agreeOn = (
  [plain, safe]: (typeof pairs)[number],
  described: unknown,
  input: unknown,
) => {
  const result = untyped(main[safe], described, input);
  assert.ok(isResult(result));
  const expected = fromMain(result);
  const tagged =
    "error" in expected ? { error: retagged(expected.error) } : expected;
  const waiting = untyped(forFpTs[plain], described);
  assert.ok(typeof waiting === "function");
  const inEffect = untyped(forEffect[plain], described, input);
  const inNeverthrow = untyped(forNeverthrow[plain], described, input);
  assert.deepEqual(answerOf(fromEffect, inEffect), tagged, "Effect");
  const inFpTs = pipe(untyped(waiting, input), value =>
    answerOf(fromFpTs, value),
  );
  assert.deepEqual(inFpTs, tagged, "fp-ts");
  assert.deepEqual(answerOf(fromNeverthrow, inNeverthrow), expected);
  return expected;
};
