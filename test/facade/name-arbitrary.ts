import * as fc from "fast-check";
import type { Constructors, Target } from "../../src/facade/index.ts";

const asciiCount = 128;
const asciiCharacterAt = (_: unknown, code: number): string =>
  String.fromCodePoint(code);
const ascii = Array.from({ length: asciiCount }, asciiCharacterAt);
/** Accents in both forms, a control above ASCII, and one and two units. */
const others = ["\u00e9", "e\u0301", "\u0085", "\u8acb", "\u{1f600}"];
const candidates = [...ascii, ...others];

/** Allowed inside a name, even where a target refuses the character alone. */
const innerOnly = [".", " "];
const maxInnerLength = 8;
const emptyText = "";

/** Ordinary names and valid lookalikes of Windows device names like `COM1`. */
const nearNames = ["data", "report.txt", "NULL", "conx", "COM0", "COM10", "au"];

/**
 * Makes names that a target accepts. Each name is built from parts that keep it
 * valid, because a filter tries again without limit until a text passes.
 *
 * The target checks the candidate units once. Only a unit accepted on its own
 * can end an assembled name, keeping trailing dots and spaces out of Windows
 * names. Every reserved Windows device name starts with two ASCII letters.
 * An assembled name starts with a character outside the ASCII letters or
 * with an ASCII letter followed by a character outside the ASCII letters.
 * The fixed examples cover ordinary names like `data` and valid names that
 * resemble devices, like `COM0`.
 */
export const nameOf = <T extends Target>({
  safeSegment,
}: Pick<Constructors<T>, "safeSegment">): fc.Arbitrary<string> => {
  const isName = (text: string): boolean => safeSegment(text).success;
  const lastUnits = candidates.filter(isName);
  const innerUnits = [...lastUnits, ...innerOnly];
  const otherUnits = innerUnits.filter(startsWithoutAsciiLetter);
  const other = fc.constantFrom(...otherUnits);
  const letter = fc.constantFrom(...lastUnits.filter(startsWithAsciiLetter));
  const start = fc.oneof(other, fc.tuple(letter, other).map(join));
  const inner = fc.string({
    unit: fc.constantFrom(...innerUnits),
    maxLength: maxInnerLength,
  });
  const last = fc.constantFrom(...lastUnits);
  return fc.oneof(
    last,
    fc.constantFrom(...nearNames),
    fc.tuple(start, inner, last).map(join),
  );
};

const startsWithAsciiLetter = (text: string): boolean =>
  /^[A-Za-z]/u.test(text);
const startsWithoutAsciiLetter = (text: string): boolean =>
  !startsWithAsciiLetter(text);
const join = (parts: ReadonlyArray<string>): string => parts.join(emptyText);
