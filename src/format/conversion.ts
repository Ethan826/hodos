import type { Codec, Conversion } from "../domain/conversion.ts";
import { single } from "../domain/conversion.ts";
import type { Result } from "../domain/result.ts";
import { fail, succeed } from "../domain/result.ts";
import { isText } from "../domain/text.ts";

/**
 * What the `read` of a program's own conversion returns. `error` is a short
 * text that says what was expected, such as `"a postcode"`.
 */
export type Reading<A> =
  | { readonly success: true; readonly data: A }
  | { readonly success: false; readonly error: string };

/** Any value but `undefined`, which means that a value is absent. */
type Present = object | string | number | bigint | boolean | symbol | null;

/** The two functions of a program's own conversion. Both must be pure. */
export interface Functions<A> {
  readonly read: (text: string) => Reading<A>;
  readonly write: (value: A) => string;
}

/**
 * The same functions with the type of the value left out. `write` is a
 * method here because TypeScript compares the parameters of methods loosely.
 * That lets a `write` for one type stand where any value may come, and the
 * types of a route make sure that only the right values do.
 */
interface ErasedFunctions {
  readonly read: (text: string) => Reading<unknown>;
  write(value: unknown): unknown;
}

/** A fallback when a conversion supplies no usable value or text. */
const anotherValue = "another value";

/**
 * Makes a conversion from a program's own two functions. `read` must undo
 * `write`. Both functions must be pure, and exceptions reach the caller.
 * Hodos escapes the text, so a writer for `"A B"` returns it with the space.
 * `undefined` represents absence. A read that gives it is refused, and
 * a write never hands it to the program's function.
 */
export const conversion = <A extends Present>(
  functions: Functions<A>,
): Conversion<A> => single(erase(functions));

const erase = (functions: ErasedFunctions): Codec => ({
  read: text => fromReading(functions.read(text)),
  write: value => {
    if (value === undefined) return fail(anotherValue);
    const text = functions.write(value);
    return isText(text) ? succeed(text) : fail(anotherValue);
  },
  choices: [],
});

/** Reads the result once, including when its data comes from a getter. */
const fromReading = (reading: Reading<unknown>): Result<unknown, string> => {
  if (!reading.success) return fail(reading.error);
  const data = reading.data;
  return data === undefined ? fail(anotherValue) : succeed(data);
};
