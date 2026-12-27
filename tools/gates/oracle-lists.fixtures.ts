import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Result, Schema } from "effect";
import { repository } from "./lint-fixtures.ts";

/** A list that another program recorded, and its SHA-256 digest. */
interface Recorded {
  readonly file: string;
  readonly digest: string;
}

/** Written by `record-reserved-names.py` with CPython 3.13.12. */
export const reservedNames: Recorded = {
  file: "tools/gates/reserved-names.json",
  digest: "1e9d92e560b4f53662d6910444af2373382257041607e354b28522c7a027dcf6",
};

/** Written by `record-unicode-sets.pl` with Perl 5.38.2. */
export const unicodeSets: Recorded = {
  file: "tools/gates/unicode-sets.json",
  digest: "807182e6983a0d477be7cc1e38b20e5b5326812d62ca5923df1a11d2038f14c6",
};

const Texts = Schema.Record(Schema.String, Schema.String);

/** What CPython says about names. The script explains the two notations. */
export const ReservedNames = Schema.Struct({
  source: Schema.String,
  python: Schema.String,
  around: Schema.Array(Schema.String),
  names: Texts,
  frames: Texts,
});
/** The decoded CPython list of name flags and code point ranges. */
export type ReservedNames = typeof ReservedNames.Type;

/** The members of Unicode properties, as Perl knows them. */
export const UnicodeSets = Schema.Struct({
  source: Schema.String,
  unicode: Schema.String,
  sets: Schema.Struct({
    Bidi_Control: Schema.String,
    Dash_Punctuation: Schema.String,
    Default_Ignorable_Code_Point: Schema.String,
    Format: Schema.String,
    Noncharacter_Code_Point: Schema.String,
    Prepended_Concatenation_Mark: Schema.String,
    White_Space: Schema.String,
  }),
});

/** The SHA-256 of a text, in hexadecimal. */
const digestOf = (text: string): string =>
  createHash("sha256").update(text).digest("hex");

/** Refuses a list that somebody changed by hand, or a new recording. */
const checkDigest = (text: string, { file, digest }: Recorded): void => {
  assert.equal(digestOf(text), digest, file + " is not the recorded list");
};

/** Reads a recorded list after comparing it with its digest. */
export const readRecorded = <Value>(
  recorded: Recorded,
  schema: Schema.Codec<Value, unknown>,
): Value => {
  const text = readFileSync(join(repository, recorded.file), "utf8");
  checkDigest(text, recorded);
  const decode = Schema.decodeUnknownResult(Schema.fromJsonString(schema));
  const read = decode(text);
  if (Result.isFailure(read))
    assert.fail(`${recorded.file}: ${read.failure.message}`);
  return read.success;
};

const radix = 16;
const firstSurrogate = 0xd800;
const lastSurrogate = 0xdfff;
const lastCodePoint = 0x10_ffff;
const codePointRange = /^([0-9a-f]{1,6})(?:-([0-9a-f]{1,6}))?(?![\s\S])/u;

const isSurrogate = (point: number): boolean =>
  point >= firstSurrogate && point <= lastSurrogate;

/** The characters from the first code point to the last, without surrogates. */
export const charactersFrom = (
  first: number,
  last: number,
): ReadonlyArray<string> => {
  const pointAt = (_: unknown, offset: number) => first + offset;
  const isCharacter = (point: number) => !isSurrogate(point);
  const characterOf = (point: number) => String.fromCodePoint(point);
  return Array.from({ length: last - first + 1 }, pointAt)
    .filter(isCharacter)
    .map(characterOf);
};

/** Reads space-separated hexadecimal ranges, such as `61c 200e-200f`. */
export const charactersIn = (ranges: string): ReadonlyArray<string> =>
  ranges.split(" ").flatMap(charactersOf);

/** Reads one point or an inclusive range, rejecting malformed bounds. */
const charactersOf = (range: string): ReadonlyArray<string> => {
  const match = codePointRange.exec(range);
  const first = match?.[1];
  const message = `Invalid code point range ${JSON.stringify(range)}`;
  assert.ok(first !== undefined, message);
  const start = parseInt(first, radix);
  const end = parseInt(match?.[2] ?? first, radix);
  assert.ok(start <= end && end <= lastCodePoint, message);
  return charactersFrom(start, end);
};
