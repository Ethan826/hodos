import assert from "node:assert/strict";
import * as fc from "fast-check";
import type * as hodos from "../../src/facade/index.ts";

/** One answer before any changes to its failure payload. */
type Answer = { readonly data: unknown } | { readonly error: unknown };

/** Specifies the expected tag of the nested name failure independently. */
const taggedReason = (reason: unknown) => {
  assert.ok(typeof reason === "object" && reason !== null && "code" in reason);
  const { code, ...fields } = reason;
  return { _tag: code, ...fields };
};

const tagged = (answer: Answer): Answer => {
  if ("data" in answer) return answer;
  const failure = answer.error;
  assert.ok(
    typeof failure === "object" && failure !== null && "code" in failure,
  );
  const { code, ...fields } = failure;
  const error =
    "reason" in failure
      ? { _tag: code, ...fields, reason: taggedReason(failure.reason) }
      : { _tag: code, ...fields };
  return { error };
};

/** Extracts a safe result without changing its payload. */
export const fromMain = (result: hodos.SafeResult<unknown, unknown>): Answer =>
  result.success ? { data: result.data } : { error: result.error };
/** Extracts an Effect result without changing its payload. */
export const fromEffect = (result: object): Answer =>
  "success" in result
    ? { data: result.success }
    : { error: "failure" in result ? result.failure : result };
/** Extracts an Either without changing its payload. */
export const fromFpTs = (result: object): Answer =>
  "right" in result
    ? { data: result.right }
    : { error: "left" in result ? result.left : result };
/** Extracts a neverthrow result without changing its payload. */
export const fromNeverthrow = (result: object): Answer =>
  "value" in result
    ? { data: result.value }
    : { error: "error" in result ? result.error : result };

/** Checks each adapter against the main entry’s complete result. */
export const agree = (
  label: string,
  main: Answer,
  [effect, fpTs, neverthrow]: readonly [Answer, Answer, Answer],
) => {
  const expected = tagged(main);
  assert.deepEqual(effect, expected, "Effect " + label);
  assert.deepEqual(fpTs, expected, "fp-ts " + label);
  assert.deepEqual(neverthrow, main, "neverthrow " + label);
};

/** Includes arbitrary UTF-16 units and deliberately awkward spellings. */
export const texts = fc.oneof(
  fc.string({ unit: "binary", maxLength: 12 }),
  fc.constantFrom(
    "",
    ".",
    "..",
    "a",
    "a/b",
    "/a/",
    "C:\\a\\",
    "NUL",
    "%2e",
    "json",
  ),
);
