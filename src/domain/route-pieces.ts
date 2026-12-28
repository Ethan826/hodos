import type { Codec, ConversionParts, Presence, Shape } from "./conversion.ts";
import { isConversion, isPlain, partsOf } from "./conversion.ts";
import { flow, pipe } from "./flow.ts";
import type { InvalidRoute } from "./invalid-route.ts";
import type { InvalidText } from "./invalid-text.ts";
import { invalidTextAt } from "./invalid-text.ts";
import { isPlainObject, ownNames } from "./plain-object.ts";
import type { PlainObject } from "./plain-object.ts";
import type { Result } from "./result.ts";
import { all, fail, flatMap, map, mapError, succeed } from "./result.ts";
import {
  admitPathName,
  admitQueryName,
  invalidConversionFor,
  misplaced,
} from "./route-names.ts";
import type { Segment } from "./segment.ts";
import { isText } from "./text.ts";
import { segment } from "./url.ts";

/** A parameter that takes one whole name of a path. */
export interface PathParameter {
  readonly name: string;
  readonly codec: Codec;
}

/** One name of a route's path: a checked fixed name, or a parameter. */
export type PathPiece = { readonly fixed: Segment<"url"> } | PathParameter;

/** A parameter of a route's query. */
export interface QueryParameter {
  readonly name: string;
  readonly conversion: ConversionParts<Shape, Presence>;
}

/** The name of a parameter. */
export const nameOf = ({ name }: { readonly name: string }): string => name;

/** The failure of a path or query with an invalid description shape. */
export const invalidDescription = (
  part: "path" | "query",
): Result<never, InvalidRoute> => fail({ _tag: "InvalidDescription", part });

/**
 * Checks one item of a described path. A text such as `"users"` is a fixed
 * name and must be a valid URL name. A plain object with a text as its `name`
 * is a parameter, and its name and its conversion are checked. Anything else,
 * such as `7`, refuses the description, and so does a parameter with another
 * key. A program that writes `optional: true` there would otherwise believe
 * that it had an effect. The name is read once, so a getter cannot give one
 * name to the check and another to the route.
 */
export const admitPiece = (
  piece: unknown,
  position: number,
): Result<PathPiece, InvalidRoute> => {
  if (isText(piece)) return admitFixed(piece, position);
  if (!isPlainObject(piece) || !hasOnlyParameterKeys(piece))
    return invalidDescription("path");
  const name = piece["name"];
  if (!isText(name)) return invalidDescription("path");
  const withConversion = (checked: string) =>
    admitPathConversion(checked, piece["as"]);
  return pipe(name, admitPathName(position), flatMap(withConversion));
};

/** Whether an object has no key but those of a parameter, symbols included. */
const hasOnlyParameterKeys = (piece: PlainObject): boolean =>
  ownNames(piece).every(isParameterKey);

const isParameterKey = (key: string | symbol): boolean =>
  key === "name" || key === "as";

/** Keeps a checked URL name and reports the position of a refused one. */
const admitFixed = (
  name: string,
  position: number,
): Result<PathPiece, InvalidRoute> => {
  const invalidFixed = (fault: InvalidText<"url">): InvalidRoute => ({
    _tag: "InvalidFixedName",
    ...fault,
  });
  const fixedPiece = (fixed: Segment<"url">) => Object.freeze({ fixed });
  return pipe(
    segment(name),
    map(fixedPiece),
    mapError(flow(invalidTextAt<"url">(position), invalidFixed)),
  );
};

/**
 * A path parameter occupies one whole name, such as `7` in `/users/7`.
 * It must be present and have one value. Every choice listed with `oneOf`
 * must fit there, so a choice like `"a/b"` refuses the description.
 */
const admitPathConversion = (
  name: string,
  value: unknown,
): Result<PathPiece, InvalidRoute> => {
  const inPath = ({
    codec,
    ...rest
  }: ConversionParts<Shape, Presence>): Result<PathPiece, InvalidRoute> => {
    const choices = all(codec.choices.map(segment));
    const isAllowed = isPlain(rest) && "success" in choices;
    return isAllowed
      ? succeed(Object.freeze({ name, codec }))
      : misplaced(name);
  };
  return pipe(admitConversion(name, value), flatMap(inPath));
};

/** Checks one entry of the described query. */
export const admitParameter =
  (query: PlainObject) =>
  (
    key: string | symbol,
    position: number,
  ): Result<QueryParameter, InvalidRoute> => {
    const withConversion = (name: string) => {
      const parameter = (conversion: ConversionParts<Shape, Presence>) =>
        Object.freeze({ name, conversion });
      return pipe(admitConversion(name, query[name]), map(parameter));
    };
    return pipe(key, admitQueryName(position), flatMap(withConversion));
  };

/**
 * Takes the parts of a real conversion that is nested in an allowed way.
 * `list(list(text))` is a conversion, but no query can hold it.
 */
const admitConversion = (
  name: string,
  value: unknown,
): Result<ConversionParts<Shape, Presence>, InvalidRoute> => {
  if (!isConversion(value)) return invalidConversionFor(name);
  const parts = partsOf(value);
  if (parts.shape === "invalid") return invalidConversionFor(name);
  return parts.isMisplaced ? misplaced(name) : succeed(parts);
};
