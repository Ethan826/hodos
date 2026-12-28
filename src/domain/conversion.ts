import type { Equivalence } from "./equivalence.ts";
import { strictEqual } from "./equivalence.ts";
import type { Result } from "./result.ts";
import { fail } from "./result.ts";
import { shownBy } from "./shown.ts";

/** Whether a conversion takes one text or a list written as a repeated name. */
export type Shape = "single" | "list";

/** Whether a value may be left out. */
export type Presence = "required" | "optional";

/**
 * The two directions of a conversion, with the type of its value left out.
 * A failure is a short text that says what was expected, such as "a date".
 */
export interface Codec {
  readonly read: (text: string) => Result<unknown, string>;
  readonly write: (value: unknown) => Result<string, string>;
  /**
   * Texts that `write` gives for the choices of `oneOf`. A path refuses a
   * description with a choice that is no name, such as `"a/b"`.
   */
  readonly choices: ReadonlyArray<string>;
  /**
   * Whether two values are the same, for `conversionFaults`. Reading and
   * writing a URL never ask.
   */
  readonly equals: Equivalence;
}

/** One codec for an item, with the rules for repetition and absence. */
export interface ConversionParts<S extends Shape, P extends Presence> {
  readonly codec: Codec;
  /**
   * `"invalid"` marks something that is no conversion, such as the result of
   * `conversion({})`. A route refuses it when it is described.
   */
  readonly shape: S | "invalid";
  readonly presence: P;
  /** Records invalid nesting such as `list(optional(text))`. */
  readonly isMisplaced: boolean;
}

/** The symbol that keeps conversion data out of JSON and string keys. */
const contents: unique symbol = Symbol("hodos/Conversion");

/**
 * This key exists only in types. Using `A` for the argument and result
 * makes TypeScript keep `Conversion<string>` and `Conversion<number>`
 * distinct, though both carry the same kind of codec at runtime.
 */
declare const valueType: unique symbol;

/**
 * This key exists only in types too. It records what a conversion puts into a
 * path, so that a route can have a type for its URLs.
 */
declare const textType: unique symbol;

/** A conversion whose value type is not known here. */
export interface AnyConversion<
  out S extends Shape = Shape,
  out P extends Presence = Presence,
> {
  readonly [contents]: ConversionParts<S, P>;
}

/** A private field proves origin even when a caller copies symbol keys. */
class ConversionHandle<
  S extends Shape,
  P extends Presence,
> implements AnyConversion<S, P> {
  readonly #checked = true;
  readonly [contents]: ConversionParts<S, P>;

  constructor(parts: ConversionParts<S, P>) {
    this[contents] = Object.freeze({ ...parts });
    Object.setPrototypeOf(this, shownConversion);
    Object.freeze(this);
  }

  /** Tests the private field without calling a proxy's property traps. */
  static readonly has = (value: object): value is AnyConversion =>
    #checked in value;
}

/**
 * A conversion between texts and values of the type `A`. `Text` is the type of
 * what stands in a path for a value, such as `${number}` for an integer. It is
 * `string` when nothing more is known, or when a text can be escaped.
 */
export interface Sealed<
  out S extends Shape,
  out P extends Presence,
  in out A,
  out Text extends string = string,
> extends AnyConversion<S, P> {
  readonly [valueType]?: (value: A) => A;
  readonly [textType]?: Text;
}

/** The type of what a conversion puts into a path. */
export type TextOf<C> = C extends {
  readonly [textType]?: infer Text extends string;
}
  ? Text
  : string;

/**
 * Reads and writes one value, such as a number. Leave out `Text` for a
 * conversion of your own. Only the built-in ones know more about it.
 */
export type Conversion<A, Text extends string = string> = Sealed<
  "single",
  "required",
  A,
  Text
>;

/** Reads and writes a list, as one name repeated. */
export type List<A> = Sealed<"list", "required", A>;

/** Reads and writes a value that may be left out. */
export type Optional<C> =
  C extends Sealed<infer S, "required", infer A>
    ? Sealed<S, "optional", A>
    : never;

/** What `read` and `write` give when a conversion supplies nothing usable. */
export const anotherValue = "another value";

/** Refuses every text and every value. */
const refuseAll = (): Result<never, string> => fail(anotherValue);

/** The parts of something that is no conversion. */
export const invalidParts: ConversionParts<never, "required"> = Object.freeze({
  codec: Object.freeze({
    read: refuseAll,
    write: refuseAll,
    choices: Object.freeze([]),
    equals: strictEqual,
  }),
  shape: "invalid",
  presence: "required",
  isMisplaced: false,
});

/** Makes a conversion of one value. */
export const single = <A, Text extends string = string>(
  codec: Codec,
): Conversion<A, Text> =>
  seal({
    codec: frozen(codec),
    shape: "single",
    presence: "required",
    isMisplaced: false,
  });

/**
 * Stands for a conversion that could not be made, such as one without a
 * `write` function. Making it does not throw. The route that uses it is
 * refused, with the name of the parameter.
 */
export const invalidConversion = <A, Text extends string>(): Conversion<
  A,
  Text
> => seal(invalidParts);

/** The data behind a conversion. */
export const partsOf = <S extends Shape, P extends Presence>(
  conversion: AnyConversion<S, P>,
): ConversionParts<S, P> => conversion[contents];

/**
 * Whether a value was made by the functions of this file. A conversion from
 * a second copy of Hodos is refused, because each copy has its own class.
 */
export const isConversion = (value: unknown): value is AnyConversion =>
  typeof value === "object" && value !== null && ConversionHandle.has(value);

/** Whether a conversion takes exactly one text. */
export const isPlain = (
  parts: Omit<ConversionParts<Shape, Presence>, "codec">,
): boolean =>
  !parts.isMisplaced && parts.shape === "single" && isRequired(parts);

/** Whether a value must be there. */
export const isRequired = ({
  presence,
}: Pick<ConversionParts<Shape, Presence>, "presence">): boolean =>
  presence === "required";

/** A copy that nobody can change, with its list of texts. */
export const frozen = ({ choices, ...rest }: Codec): Codec =>
  Object.freeze({ ...rest, choices: Object.freeze([...choices]) });

/** Keeps the parts behind the private key. */
export const seal = <
  S extends Shape,
  P extends Presence,
  A,
  Text extends string,
>(
  parts: ConversionParts<S, P>,
): Sealed<S, P, A, Text> => new ConversionHandle(parts);

/** What `console.log` prints for a conversion. */
const describeConversion = (value: unknown): unknown =>
  isConversion(value) ? shownParts(partsOf(value)) : value;

/** The parts of a conversion that inspection prints. */
const shownParts = ({ shape, presence }: ConversionParts<Shape, Presence>) => ({
  shape,
  presence,
});

/** The prototype of every conversion. */
const shownConversion = /* @__PURE__ */ shownBy(describeConversion);
