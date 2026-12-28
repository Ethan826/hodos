import type {
  AnyConversion,
  Codec,
  Conversion,
  ConversionParts,
  List,
  Sealed,
  Shape,
} from "./conversion.ts";
import {
  frozen,
  invalidConversion,
  invalidParts,
  isConversion,
  isPlain,
  isRequired,
  partsOf,
  seal,
} from "./conversion.ts";

// The functions that make a conversion from others. Each of them takes any
// value from a program without types, and none throws. The route that uses the
// result is refused when it is described.

/**
 * Makes a query conversion for a repeated name, as in `tag=a&tag=b`.
 * Takes a required single conversion, so every item has one text.
 */
export const list = <A>(item: Conversion<A>): List<A> => {
  const { codec, ...inner } = partsOrInvalid(item);
  const shape = inner.shape === "invalid" ? "invalid" : "list";
  const isMisplaced = !isPlain(inner);
  return seal({ codec, shape, presence: "required", isMisplaced });
};

/**
 * Makes a conversion from another one, whose two directions become a step of
 * its own. The inner one must take exactly one text and be required, as an
 * item of a list must. The inner one writes every text, so the type of its
 * texts stays.
 */
export const wrapped =
  <A, B, Text extends string>(change: (inner: Codec) => Codec) =>
  (inner: Conversion<A, Text>): Conversion<B, Text> => {
    const parts = partsOrInvalid(inner);
    return parts.shape === "invalid"
      ? invalidConversion()
      : seal({
          codec: frozen(change(parts.codec)),
          shape: "single",
          presence: "required",
          isMisplaced: !isPlain(parts),
        });
  };

/**
 * Makes one conversion of two, such as a pair of numbers in one text. `join`
 * says how the two texts become one. Both conversions must take exactly one
 * text and be required, as an item of a list must.
 */
export const joined = <A, B>(
  first: Conversion<A>,
  second: Conversion<B>,
  join: (first: Codec, second: Codec) => Codec,
): Conversion<readonly [A, B]> => {
  const [left, right] = [partsOrInvalid(first), partsOrInvalid(second)];
  const isInvalid = left.shape === "invalid" || right.shape === "invalid";
  return isInvalid
    ? invalidConversion()
    : seal({
        codec: frozen(join(left.codec, right.codec)),
        shape: "single",
        presence: "required",
        isMisplaced: !isPlain(left) || !isPlain(right),
      });
};

/**
 * Lets a single value or an entire list be left out of the query. For
 * example, `optional(list(text))` allows an absent tag list as well as an
 * empty one, which has the spelling `tag=`.
 */
export const optional = <S extends Shape, A>(
  inner: Sealed<S, "required", A>,
): Sealed<S, "optional", A> => {
  const { codec, shape, ...rest } = partsOrInvalid(inner);
  const isMisplaced = rest.isMisplaced || !isRequired(rest);
  return seal({ codec, shape, presence: "optional", isMisplaced });
};

/**
 * The data behind a conversion. A program without types can pass anything
 * to `list`, such as `list("text")`, and that gives the invalid parts.
 */
const partsOrInvalid = <S extends Shape>(
  value: AnyConversion<S, "required">,
): ConversionParts<S, "required"> =>
  isConversion(value) ? partsOf(value) : invalidParts;
