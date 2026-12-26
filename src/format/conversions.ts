import type { Conversion } from "../domain/conversion.ts";
import { single } from "../domain/conversion.ts";
import { fail, succeed } from "../domain/result.ts";
import { isText } from "../domain/text.ts";

/** How a built-in conversion writes its values, each in one spelling. */
interface Spelled<A> {
  readonly expected: string;
  readonly isValue: (value: unknown) => value is A;
  readonly parse: (text: string) => unknown;
  readonly print: (value: A) => string;
}

/** Reads a text only if the value it gives is written as the same text. */
const spelled = <A>({
  expected,
  isValue,
  parse,
  print,
}: Spelled<A>): Conversion<A> =>
  single({
    read: text => {
      const value = parse(text);
      return isValue(value) && print(value) === text
        ? succeed(value)
        : fail(expected);
    },
    write: value => (isValue(value) ? succeed(print(value)) : fail(expected)),
    choices: [],
  });

/** Any text. In a path, only a text that is a valid URL name. */
export const text: Conversion<string> = /* @__PURE__ */ spelled({
  expected: "a text",
  isValue: isText,
  parse: value => value,
  print: value => value,
});

const isInteger = (value: unknown): value is number =>
  Number.isSafeInteger(value);

/** A whole number such as `42` or `-3`, as JavaScript writes it. */
export const integer: Conversion<number> = /* @__PURE__ */ spelled({
  expected: "a whole number",
  isValue: isInteger,
  parse: Number,
  print: String,
});

const isNumber = (value: unknown): value is number => Number.isFinite(value);

/** A finite number, as JavaScript writes it. */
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
 * Whether a value is a date with a time, made here or in another realm (a
 * frame of a page has classes of its own). `Object.prototype.toString` looks
 * at what the value is, and a tag of the value's own could make it lie.
 */
const isInstant = (value: unknown): value is Date =>
  typeof value === "object"
  && value !== null
  && !(Symbol.toStringTag in value)
  && Object.prototype.toString.call(value) === "[object Date]"
  && Number.isFinite(Number(value));

/** A `Date`, as `toISOString` writes it. */
export const instant: Conversion<Date> = /* @__PURE__ */ spelled({
  expected: "a date and time",
  isValue: isInstant,
  parse: value => new Date(value),
  print: value => value.toISOString(),
});

/** One of the listed texts. */
export const oneOf = <const Text extends string>(
  ...choices: ReadonlyArray<Text>
): Conversion<Text> => {
  const isChoice = (value: unknown): value is Text =>
    choices.some(choice => choice === value);
  const expected = "one of the listed texts";
  const admit = (value: unknown) =>
    isChoice(value) ? succeed(value) : fail(expected);
  return single({ read: admit, write: admit, choices: [...choices] });
};
