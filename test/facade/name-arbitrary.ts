import * as fc from "fast-check";
import type { Constructors, Target } from "../../src/facade/index.ts";

const asciiCount = 128;
const ascii = Array.from({ length: asciiCount }, (_, code) =>
  String.fromCodePoint(code),
);
/** Accents in both forms, a control above ASCII, and one and two units. */
const others = ["\u00e9", "e\u0301", "\u0085", "\u8acb", "\u{1f600}"];
const candidates = [...ascii, ...others];

/** Allowed inside a name, even where a target refuses the character alone. */
const innerOnly = [".", " "];
const maxInnerLength = 8;
const startsWithLetter = (text: string): boolean => /^[a-z]/iu.test(text);

/**
 * Makes names that a target accepts. Each name is built from parts that keep it
 * valid, because a filter tries again without limit until a text passes.
 *
 * The target says once which characters are names by themselves. Such a
 * character ends each name, so no name ends in a dot, which Windows refuses. A
 * longer name does not start with a letter, as every Windows device name does.
 */
export const nameOf = <T extends Target>({
  safeSegment,
}: Pick<Constructors<T>, "safeSegment">): fc.Arbitrary<string> => {
  const isName = (text: string): boolean => safeSegment(text).success;
  const lastUnits = candidates.filter(isName);
  const innerUnits = [...lastUnits, ...innerOnly];
  const firstUnits = innerUnits.filter(unit => !startsWithLetter(unit));
  const inner = fc.string({
    unit: fc.constantFrom(...innerUnits),
    maxLength: maxInnerLength,
  });
  const longName = fc
    .tuple(fc.constantFrom(...firstUnits), inner, fc.constantFrom(...lastUnits))
    .map(parts => parts.join(""));
  return fc.oneof(fc.constantFrom(...lastUnits), longName);
};
