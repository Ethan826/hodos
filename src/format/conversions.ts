import type { Conversion } from "../domain/conversion.ts";
import { single } from "../domain/conversion.ts";
import { identity } from "../domain/flow.ts";
import { fail, succeed } from "../domain/result.ts";
import { isText } from "../domain/text.ts";

/** How a built-in conversion writes its values, each in one spelling. */
interface Spelled<A> {
  readonly expected: string;
  readonly isValue: (value: unknown) => value is A;
  readonly parse: (text: string) => unknown;
  readonly print: (value: A) => string;
}

/**
 * Checks the spelling by printing the parsed value. JavaScript's own
 * parsers also accept inputs the writer never produces, such as a blank
 * string for zero or a date without its time.
 */
const spelled = <A>({
  expected,
  isValue,
  parse,
  print,
}: Spelled<A>): Conversion<A> => {
  const read = (text: string) => {
    const value = parse(text);
    const isExact = isValue(value) && print(value) === text;
    return isExact ? succeed(value) : fail(expected);
  };
  const write = (value: unknown) =>
    isValue(value) ? succeed(print(value)) : fail(expected);
  return single({ read, write, choices: [] });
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
export const integer: Conversion<number> = /* @__PURE__ */ spelled({
  expected: "a whole number",
  isValue: isInteger,
  parse: Number,
  print: String,
});

const isNumber = (value: unknown): value is number => Number.isFinite(value);

/**
 * A finite number in the spelling given by `String`, such as `1.5` or
 * `1e+21`. The reader refuses `1.50`, `NaN` and infinities.
 */
export const number: Conversion<number> = /* @__PURE__ */ spelled({
  expected: "a number",
  isValue: isNumber,
  parse: Number,
  print: String,
});

const isBoolean = (value: unknown): value is boolean =>
  typeof value === "boolean";

/** `true` or `false`. */
export const boolean: Conversion<boolean> = /* @__PURE__ */ spelled({
  expected: "true or false",
  isValue: isBoolean,
  parse: value => value === "true",
  print: String,
});

/**
 * The time a Date stores in milliseconds since 1970-01-01T00:00:00Z.
 * Calling the built-in method bypasses any date methods supplied by the
 * caller. It works on dates made in another frame of a page.
 */
const timeOf = (date: Date): number => Date.prototype.getTime.call(date);

/**
 * Checks for Date storage before calling `getTime`. A value inheriting
 * Date's methods, such as `Object.create(Date.prototype)`, has no time
 * of its own. Objects with a custom `Symbol.toStringTag` are refused
 * because the displayed tag could claim to be a Date.
 */
const isDate = (value: unknown): value is Date =>
  typeof value === "object"
  && value !== null
  && !(Symbol.toStringTag in value)
  && Object.prototype.toString.call(value) === "[object Date]";

/** An invalid date, such as `new Date(NaN)`, has no finite stored time. */
const isInstant = (value: unknown): value is Date =>
  isDate(value) && Number.isFinite(timeOf(value));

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
});

/** One of the listed texts. Case and accents are compared exactly. */
export const oneOf = <const Text extends string>(
  ...choices: ReadonlyArray<Text>
): Conversion<Text> => {
  const isChoice = (value: unknown): value is Text => {
    const matches = (choice: Text) => choice === value;
    return choices.some(matches);
  };
  const expected = "one of the listed texts";
  const admit = (value: unknown) =>
    isChoice(value) ? succeed(value) : fail(expected);
  return single({ read: admit, write: admit, choices: [...choices] });
};
