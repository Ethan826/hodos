import { pipe } from "../domain/flow.ts";
import type { Option } from "../domain/option.ts";
import { fromNullishOr, match, none, some } from "../domain/option.ts";
import type { InvalidUploadSegment } from "./invalid-upload.ts";
import { lookAlikeName } from "./invalid-upload.ts";
import { codePageDots } from "./upload-converted.ts";
import { percent, shortNameShape, unsafeEscape } from "./upload-patterns.ts";

type Rewrite = (character: string) => string;

// Older Windows programs use character sets called code pages. When a page
// lacks a character of a name, Windows can write a similar one, such as `~`
// for `～` or `f` for `ƒ`. A harmless name can then become `GIT~1`, which can
// be the short name of `.git`, or `a%2fb`, which a server decodes to `a/b`.
// See https://www.unicode.org/Public/MAPPINGS/VENDORS/MICSFT/WindowsBestFit/

/**
 * Windows replacements used to spot leading `-`, short names and escapes.
 * A replacement of `u` can complete `%u` plus four hex digits. `unsafeStart`
 * refuses leading dash punctuation and U+2212. `refuseInvisible` refuses
 * soft hyphens (U+00AD) anywhere. The escape patterns already read the
 * Arabic percent sign (U+066A) as `%`.
 *
 * For U+00F0, `e` covers the cases where `d` would fail, including `%2d`
 * at the start because `%2e` fails anywhere. For U+2081, `plainForm` gives
 * `1` and the table gives `0`. U+00B5 records the direct conversion to `u`,
 * which the check can also find through its compatibility spelling U+03BC.
 *
 * The list leaves out two digits. A page can turn `¹` (U+00B9) into `3` and
 * `⁸` (U+2078) into `9`. `plainForm` reads them as `1` and `8`, and each
 * pattern that refuses a name with `3` or `9` there also refuses it with `1`
 * or `8`.
 */
const replacements: ReadonlyArray<readonly [string, string]> = [
  ["%", "\u2030"],
  ["~", "\u02dc\u0303\u223c\u2248"],
  [
    "-",
    "\u00ac\u2194\u2213\u2500\u2502\u250c\u2518\u252c\u2534\u2550\u2552\u2554"
      + "\u255b\u255c\u255d\u2564\u2565\u2566\u2567\u2568\u2569\u2580\u2584"
      + "\u2588\u2591\u2592\u2593\u25ac",
  ],
  ["0", "\u0660\u2081\u25cb\u25d9\u263c"],
  ["1", "\u00bc\u00bd\u0661"],
  ["2", "\u0662"],
  ["3", "\u00be\u0663"],
  ["4", "\u0664"],
  ["5", "\u0665"],
  ["6", "\u0666"],
  ["7", "\u0667"],
  ["8", "\u0668\u221e"],
  ["9", "\u0669"],
  ["a", "\u00c6\u00e6\u03b1"],
  ["b", "\u0180"],
  ["c", "\u00a2\u00a9\u00e8"],
  ["d", "\u00d0\u0110\u0111\u0189\u03b4\u266a\u266b"],
  ["e", "\u00f0\u03b5\u2107\u212e"],
  ["f", "\u0191\u0192\u0278\u03a6\u03c6"],
  ["u", "\u00b5\u03bc"],
];

const emptyText = "";
const dot = ".";
const mark = /\p{M}/gu;
/** U+2212 can appear after normalizing `⁻` or `₋` and become `-`. */
const signStart = /^[~\u2212-]/u;
const oneAscii = /^\p{ASCII}$/u;
const notAscii = /\P{ASCII}/gu;
const hasNonAscii = /\P{ASCII}/u;
const convertedDot = /* @__PURE__ */ new RegExp(`[${codePageDots}]`, "gu");

/** The escapes of `~` and `-`, which are safe in most places in a name. */
const tildeEscape = /* @__PURE__ */ new RegExp(percent + "7e", "giu");
const dashEscape = /* @__PURE__ */ new RegExp(percent + "2d", "giu");

/**
 * Refuses a name that starts with `~` or `-`, has the form of a short name or
 * has an unsafe escape, once other programs have rewritten it. For Unicode
 * names, check the original spelling and the spellings composed by NFC and
 * NFKC. For each, try `plainFirst` and `windowsFirst` because `è`, for
 * example, can become `e` on one page and `c` on another. `～root`, `─rf`,
 * `GIT～1`, `%7eroot` and `a%2ƒb` fail. `A～Z.txt` and `100‰.txt` pass.
 */
export const refuseSign = (text: string): Option<InvalidUploadSegment> => {
  const refused = hasNonAscii.test(text)
    ? hasUnsafeUnicodeSpelling(text)
    : hasUnsafeSign(text);
  return refused ? some(lookAlikeName()) : none();
};

/**
 * Keep the original marks, and also check spellings that compose them.
 * NFC can join `e` and U+0300 into `è`, which can become `c` on page 852.
 * NFKC also replaces compatible forms before the page sees them.
 */
const hasUnsafeUnicodeSpelling = (text: string): boolean => {
  const isUnsafeAfterComposition = (form: "NFC" | "NFKC") => {
    const composed = text.normalize(form);
    return composed !== text && hasUnsafeRewrite(composed);
  };
  return (
    hasUnsafeRewrite(text)
    || isUnsafeAfterComposition("NFC")
    || isUnsafeAfterComposition("NFKC")
  );
};

const hasUnsafeRewrite = (text: string): boolean => {
  const isUnsafe = (rewrite: Rewrite) =>
    hasUnsafeSign(text.replace(notAscii, rewrite));
  return [plainFirst, windowsFirst].some(isUnsafe);
};

/**
 * Reads `%7e` as `~` and `%2d` as `-` for the start and the short name, since
 * a server can decode them. `foo%7Ebar.txt` passes.
 */
const hasUnsafeSign = (text: string): boolean => {
  const decoded = text.replace(tildeEscape, "~").replace(dashEscape, "-");
  return (
    signStart.test(decoded)
    || shortNameShape.test(decoded)
    || hasShortNameWithConvertedDot(decoded)
    || unsafeEscape.test(text)
  );
};

/**
 * A page can supply the dot before the extension, as in `GIT~1•TXT`.
 * Try each dot separately because the stem can contain other look-alikes.
 */
const hasShortNameWithConvertedDot = (name: string): boolean => {
  if (!name.includes("~") || name.includes(dot)) return false;
  const yieldsShortName = ({ 0: character, index }: RegExpMatchArray) => {
    const noMatch = () => false;
    const checkAt = (offset: number) => {
      const withDot =
        name.slice(0, offset) + dot + name.slice(offset + character.length);
      return shortNameShape.test(withDot);
    };
    return pipe(
      fromNullishOr(index),
      match({ onNone: noMatch, onSome: checkAt }),
    );
  };
  return Array.from(name.matchAll(convertedDot)).some(yieldsShortName);
};

/**
 * Prefers the plain form if it is one ASCII character, such as `e` for `è`.
 * It tries the Windows replacement next. For a decomposed spelling it
 * also checks the letters the page can replace, such as `α` from `ά`.
 */
const plainFirst: Rewrite = character => {
  const plain = plainForm(character);
  if (oneAscii.test(plain)) return plain;
  const fallback = () => convertedPlainForm(plain, character);
  return replacedOr(fallback, character);
};

const convertedPlainForm = (plain: string, character: string): string =>
  plain === character ? plain : plain.replace(notAscii, windowsReplacement);

const windowsReplacement: Rewrite = character => {
  const unchanged = () => character;
  return replacedOr(unchanged, character);
};

/**
 * Prefers what Windows can write, such as `c` for `è`. The replacements
 * here each occupy one character. Preserve that length when a character
 * such as `™` has no replacement in the table and NFKC would expand it.
 */
const windowsFirst: Rewrite = character => {
  const plain = plainForm(character);
  const fallback = () => (oneAscii.test(plain) ? plain : character);
  return replacedOr(fallback, character);
};

/** The sign, digit or letter of a row. */
const resultOf = ([result]: readonly [string, string]): string => result;

/** What Windows writes for a character in the list, or else the fallback. */
const replacedOr = (fallback: () => string, character: string): string => {
  const isReplaced = ([, characters]: readonly [string, string]) =>
    characters.includes(character);
  return pipe(
    fromNullishOr(replacements.find(isReplaced)),
    match({ onNone: fallback, onSome: resultOf }),
  );
};

/**
 * A character without its accents, in the compatible spelling of Unicode:
 * `e` for `é` and `~` for `～`. A lone accent stays as it is.
 * @see https://www.unicode.org/reports/tr15/
 */
const plainForm: Rewrite = character => {
  const plain = character.normalize("NFKD").replace(mark, emptyText);
  return plain === emptyText ? character : plain;
};
