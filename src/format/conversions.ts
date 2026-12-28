import type { AnyConversion, Conversion } from "../domain/conversion.ts";
import { invalidConversion, single } from "../domain/conversion.ts";
import type { Equivalence } from "../domain/equivalence.ts";
import { strictEqual } from "../domain/equivalence.ts";
import { identity, pipe } from "../domain/flow.ts";
import { isNonEmpty } from "../domain/list.ts";
import { fromNullishOr, match } from "../domain/option.ts";
import { fail, succeed } from "../domain/result.ts";
import { isText } from "../domain/text.ts";
import type { Written } from "./written-text.ts";
import { isInstant, isSameInstant, timeOf } from "./instant-time.ts";

/** How a built-in conversion writes its values, each in one spelling. */
interface Spelled<A> {
  readonly expected: string;
  readonly isValue: (value: unknown) => value is A;
  readonly parse: (text: string) => unknown;
  readonly print: (value: A) => string;
  /** The texts of `oneOf`, for the check of a path. */
  readonly choices?: ReadonlyArray<string>;
  readonly equals?: Equivalence;
}

/**
 * Checks the spelling by printing the parsed value. JavaScript's own
 * parsers also accept inputs the writer never produces, such as a blank
 * string for zero or a date without its time.
 *
 * `Text` is a promise about what `print` writes, such as `${number}`. The
 * compiler takes our word for it, because `String` gives a plain `string`.
 */
const spelled = <A, Text extends string = string>({
  expected,
  isValue,
  parse,
  print,
  choices = [],
  equals = strictEqual,
}: Spelled<A>): Conversion<A, Text> => {
  const read = (text: string) => {
    const value = parse(text);
    const isExact = isValue(value) && print(value) === text;
    return isExact ? succeed(value) : fail(expected);
  };
  const write = (value: unknown) =>
    isValue(value) ? succeed(print(value)) : fail(expected);
  return single({ read, write, choices, equals });
};

/**
 * Text as supplied, including an empty string in a single query value.
 * The URL format checks for complete Unicode characters. In a path it also
 * applies the URL name rules, so `"/"` and `".."` are refused.
 */
export const text: Conversion<string> = /* @__PURE__ */ spelled({
  expected: "a text",
  isValue: isText,
  parse: identity,
  print: identity,
});

const isInteger = (value: unknown): value is number =>
  Number.isSafeInteger(value);

/**
 * A safe integer, between ±`Number.MAX_SAFE_INTEGER` inclusive. A reader
 * accepts `42` and `-3` as written and refuses alternate spellings such as
 * `042`, `+1` and `1e3`. Both zeros write as `0`.
 */
export const integer: Conversion<number, `${number}`> = /* @__PURE__ */ spelled(
  {
    expected: "a whole number",
    isValue: isInteger,
    parse: Number,
    print: String,
  },
);

const isFiniteNumber = (value: unknown): value is number =>
  Number.isFinite(value);

/**
 * A finite number in the spelling given by `String`, such as `1.5` or
 * `1e+21`. The reader refuses `1.50`, `NaN` and infinities. Its texts have the
 * type `string`, because a URL has `1e%2B21` for `1e+21`, and that is no
 * `${number}`.
 */
export const number: Conversion<number> = /* @__PURE__ */ spelled({
  expected: "a number",
  isValue: isFiniteNumber,
  parse: Number,
  print: String,
});

const isBoolean = (value: unknown): value is boolean =>
  typeof value === "boolean";

/**
 * Any text but `true` gives `false`. The caller then writes the value again
 * and compares, so `yes` is refused.
 */
const parseBoolean = (text: string): boolean => text === "true";

/** `true` or `false`. */
export const boolean: Conversion<boolean, `${boolean}`> =
  /* @__PURE__ */ spelled({
    expected: "true or false",
    isValue: isBoolean,
    parse: parseBoolean,
    print: String,
  });

/**
 * A valid `Date` in the UTC spelling of `toISOString`, such as
 * `2020-02-29T00:00:00.000Z`. The exact comparison refuses both shorter
 * spellings and dates JavaScript might roll into another month.
 */
export const instant: Conversion<Date> = /* @__PURE__ */ spelled({
  expected: "a date and time",
  isValue: isInstant,
  parse: value => new Date(value),
  print: value => new Date(timeOf(value)).toISOString(),
  equals: isSameInstant,
});

/** What `oneOf` can list. */
type Choice = string | number | boolean;

/** How `oneOf` reads each kind of choice. `String` writes them all. */
const kinds = [
  { isChoice: isText, parse: identity<string> },
  { isChoice: isFiniteNumber, parse: Number },
  { isChoice: isBoolean, parse: parseBoolean },
];

/**
 * One of the listed texts, numbers or booleans, such as
 * `oneOf("edit", "view")` or `oneOf(10, 25, 50)`. Texts are compared exactly,
 * with their case and accents. A number is written as `number` writes it, so
 * `10` reads, and `10.0` and `1e1` do not. `0` and `-0` are one choice.
 *
 * All choices are of one kind, because `"1"` and `1` would be one text in a
 * URL. A choice of another kind, `NaN` or an infinity gives an invalid
 * conversion, and so does an empty list. Describing a route with it fails.
 */
export function oneOf<const Text extends string>(
  ...choices: ReadonlyArray<Text>
): Conversion<Text, Written<Text>>;
/** One of the listed numbers. */
export function oneOf<const Listed extends number>(
  ...choices: ReadonlyArray<Listed>
): Conversion<Listed, Written<`${Listed}`>>;
/** One of the listed booleans, such as `oneOf(true)` for a flag. */
export function oneOf<const Listed extends boolean>(
  ...choices: ReadonlyArray<Listed>
): Conversion<Listed, Written<`${Listed}`>>;
/** One of the listed values. */
export function oneOf(...choices: ReadonlyArray<unknown>): AnyConversion {
  const listed = new Set(choices);
  const isListed = (value: unknown): value is Choice => listed.has(value);
  const hasOnly = ({ isChoice }: (typeof kinds)[number]) =>
    isNonEmpty(choices) && choices.every(isChoice);
  const conversionOf = ({ parse }: (typeof kinds)[number]) =>
    spelled({
      expected: "one of the listed values",
      isValue: isListed,
      parse,
      print: String,
      choices: choices.map(String),
    });
  return pipe(
    fromNullishOr(kinds.find(hasOnly)),
    match({ onNone: invalidConversion, onSome: conversionOf }),
  );
}
