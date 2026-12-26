import type { Result } from "./result.ts";

/** Whether a conversion takes one text or a repeated name. */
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
  /** The only texts that it has, if the program listed them. */
  readonly choices: ReadonlyArray<string>;
}

/** What a conversion is made of. */
export interface ConversionParts<S extends Shape, P extends Presence> {
  readonly codec: Codec;
  readonly shape: S;
  readonly presence: P;
  /** Whether it was built from a conversion that cannot be inside it. */
  readonly isMisplaced: boolean;
}

/** The private key of a conversion's data, as in `Segment`. */
const contents: unique symbol = Symbol("hodos/Conversion");

/** A key that no value has. It keeps the type `A` apart from other types. */
declare const valueType: unique symbol;

/** A conversion whose value type is not known here. */
export interface AnyConversion<
  out S extends Shape = Shape,
  out P extends Presence = Presence,
> {
  readonly [contents]: ConversionParts<S, P>;
}

/** A conversion between texts and values of the type `A`. */
export interface Sealed<
  out S extends Shape,
  out P extends Presence,
  in out A,
> extends AnyConversion<S, P> {
  readonly [valueType]?: (value: A) => A;
}

/** Reads and writes one value, such as a number. */
export type Conversion<A> = Sealed<"single", "required", A>;

/** Reads and writes a list, as one name repeated. */
export type List<A> = Sealed<"list", "required", A>;

/** Reads and writes a value that may be left out. */
export type Optional<C> =
  C extends Sealed<infer S, "required", infer A>
    ? Sealed<S, "optional", A>
    : never;

/** Makes a conversion of one value. */
export const single = <A>(codec: Codec): Conversion<A> =>
  seal({
    codec: frozen(codec),
    shape: "single",
    presence: "required",
    isMisplaced: false,
  });

/** Makes a list of values, written as a repeated name. */
export const list = <A>(item: Conversion<A>): List<A> => {
  const { codec, ...inner } = partsOf(item);
  const isMisplaced = !isPlain(inner);
  return seal({ codec, shape: "list", presence: "required", isMisplaced });
};

/** Lets a value be left out. */
export const optional = <S extends Shape, A>(
  inner: Sealed<S, "required", A>,
): Sealed<S, "optional", A> => {
  const { codec, shape, ...rest } = partsOf(inner);
  const isMisplaced = rest.isMisplaced || !isRequired(rest);
  return seal({ codec, shape, presence: "optional", isMisplaced });
};

/** The data behind a conversion. */
export const partsOf = <S extends Shape, P extends Presence>(
  conversion: AnyConversion<S, P>,
): ConversionParts<S, P> => conversion[contents];

/** Whether a value was made by the functions of this file. */
export const isConversion = (value: unknown): value is AnyConversion =>
  typeof value === "object" && value !== null && contents in value;

/** Whether a conversion takes exactly one text. */
export const isPlain = (
  parts: Omit<ConversionParts<Shape, Presence>, "codec">,
): boolean =>
  !parts.isMisplaced && parts.shape === "single" && isRequired(parts);

const isRequired = ({
  presence,
}: Pick<ConversionParts<Shape, Presence>, "presence">): boolean =>
  presence === "required";

/** A copy that nobody can change, with its list of texts. */
const frozen = ({ read, write, choices }: Codec): Codec =>
  Object.freeze({ read, write, choices: Object.freeze([...choices]) });

const seal = <S extends Shape, P extends Presence, A>(
  parts: ConversionParts<S, P>,
): Sealed<S, P, A> => Object.freeze({ [contents]: Object.freeze(parts) });
