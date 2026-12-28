import type { Codec, Conversion } from "../domain/conversion.ts";
import {
  anotherValue,
  invalidConversion,
  single,
} from "../domain/conversion.ts";
import { wrapped } from "../domain/combined-conversions.ts";
import { either, strictEqual } from "../domain/equivalence.ts";
import { pipe } from "../domain/flow.ts";
import type { Result } from "../domain/result.ts";
import { fail, flatMap, liftPredicate, succeed } from "../domain/result.ts";
import { isText } from "../domain/text.ts";
import { isObject } from "../domain/plain-object.ts";
import { isSameValue } from "./instant-time.ts";

/**
 * What the `read` of a program's own conversion returns. `error` is a short
 * text that says what was expected, such as `"a postcode"`.
 */
export type Reading<A> =
  | { readonly success: true; readonly data: A }
  | { readonly success: false; readonly error: string };

/** Any value but `undefined`, which means that a value is absent. */
type Present = object | string | number | bigint | boolean | symbol | null;

/**
 * The two functions of a program's own conversion. Both must be pure. `read`
 * takes a text for `conversion`, and a value of the inner conversion for
 * `transform`.
 */
export interface Functions<A, Input = string> {
  readonly read: (input: Input) => Reading<A>;
  readonly write: (value: A) => NoInfer<Input>;
}

/** What a program without types can pass in place of its two functions. */
interface LooseFunctions {
  readonly read?: unknown;
  readonly write?: unknown;
}

/**
 * Any function of a program. This type leaves out the type of the value, so
 * a `write` for one type stands where any value may come. The types of a
 * route make sure that only the right values do, and an answer of any kind
 * is checked.
 */
type Callable = (this: unknown, input: unknown) => unknown;

/** What a `read` might return. An object can lack every field. */
interface LooseReading {
  readonly success?: unknown;
  readonly data?: unknown;
  readonly error?: unknown;
}

/** Any text as it is, for a program's own `read` to judge. */
const anyText: Conversion<string> = /* @__PURE__ */ single({
  read: succeed,
  write: value => (isText(value) ? succeed(value) : fail(anotherValue)),
  choices: [],
  equals: strictEqual,
});

/**
 * Makes a conversion from a program's own two functions. `read` must undo
 * `write`. Both functions must be pure, and exceptions reach the caller.
 * Hodos escapes the text, so a writer for `"A B"` returns it with the space.
 * `undefined` represents absence. A read that gives it is refused, and
 * a write never hands it to the program's function.
 *
 * An argument without both functions gives an invalid conversion, and
 * describing a route with it fails.
 */
export const conversion = <A extends Present>(
  functions: Functions<A>,
): Conversion<A> => pipe(anyText, transform(functions));

/**
 * Makes a conversion from another one, such as a `UserId` from `integer`. The
 * inner conversion reads the text, and then `read` takes its value. `write`
 * undoes `read`, and the inner conversion writes what it gives. So a program
 * needs no integer parser of its own:
 *
 * ```ts
 * const userId = pipe(
 *   integer,
 *   transform({
 *     read: id =>
 *       id > 0
 *         ? { success: true, data: UserId(id) }
 *         : { success: false, error: "a positive whole number" },
 *     write: id => id,
 *   }),
 * );
 * ```
 *
 * `pipe` is that of Effect or fp-ts. Without one, write
 * `transform({ read: (id: number) => ... })(integer)`.
 *
 * `transform` is the name in Effect's `SchemaTransformation`. There neither
 * function can refuse. Here `read` can, as in Effect's `Optic.makePrism`, and
 * `write` cannot. The rules of `conversion` hold here too: both functions must
 * be pure, `read` must undo `write`, and `undefined` means an absent value.
 *
 * If the two functions do not undo each other, the value can change on its way
 * through a URL. Hodos does not write a URL for a value whose text does not
 * read back or is then written in another way. A value that comes back changed,
 * with the same text, passes, because Hodos does not know when two of your
 * values are the same. `conversionFaults` finds both in a test.
 *
 * The inner conversion is one that `list` takes, so put `list` or `optional`
 * around the result. A route refuses anything else when it is described. In a
 * path, every choice of an inner `oneOf` must be a name that a URL can have,
 * those that `read` refuses included.
 */
export const transform = <B extends Present, A, Text extends string>(
  functions: Functions<B, A>,
): ((inner: Conversion<A, Text>) => Conversion<B, Text>) =>
  fromFunctions(functions);

const isCallable = (value: unknown): value is Callable =>
  typeof value === "function";

/**
 * Takes each function once, so a later change to the object does not change
 * the conversion. Each call still passes the object as `this`, because the
 * functions can be methods of a class.
 */
const fromFunctions = <A, B, Text extends string>(
  functions: LooseFunctions | null | undefined,
): ((inner: Conversion<A, Text>) => Conversion<B, Text>) => {
  const { read, write } = functions ?? {};
  if (!isCallable(read) || !isCallable(write)) return invalidConversion;
  const readValue = (value: unknown) =>
    fromReading(Reflect.apply(read, functions, [value]));
  const writeValue = (value: unknown) =>
    value === undefined
      ? fail(anotherValue)
      : succeed(Reflect.apply(write, functions, [value]));
  const throughInner = (inner: Codec): Codec => ({
    read: text => pipe(inner.read(text), flatMap(readValue)),
    write: value => pipe(writeValue(value), flatMap(inner.write)),
    choices: inner.choices,
    // A `UserId` can be the number itself with another type, or an object. The
    // inner comparison accepts only equal data, so asking both is safe.
    equals: either(inner.equals, isSameValue),
  });
  return wrapped(throughInner);
};

const isLooseReading = (value: unknown): value is LooseReading =>
  isObject(value);

/**
 * Takes what a `read` returned. Only `success: true` with `data` other than
 * `undefined` is a success. Everything else is a refusal, such as a `read`
 * that forgot its `return`. Only `success: false` with a text `error` can
 * supply the reason. Each field is read once, since it can come from a getter.
 */
const fromReading = (reading: unknown): Result<unknown, string> => {
  if (!isLooseReading(reading)) return fail(anotherValue);
  const success = reading.success;
  if (success === true) return fromData(reading.data);
  if (success === false) return fromError(reading.error);
  return fail(anotherValue);
};

const isPresent = (data: unknown): boolean => data !== undefined;

/** The value that a `read` gave. `undefined` means that there is none. */
const fromData = (data: unknown): Result<unknown, string> =>
  pipe(data, liftPredicate(isPresent, noValue));

const noValue = (): string => anotherValue;

const fromError = (error: unknown): Result<never, string> =>
  fail(isText(error) ? error : anotherValue);
