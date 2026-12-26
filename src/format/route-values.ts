import { pipe } from "../domain/flow.ts";
import type { Option } from "../domain/option.ts";
import { fromNullishOr, map, none, some } from "../domain/option.ts";
import type { PlainObject } from "../domain/plain-object.ts";
import { isPlainObject, ownNames } from "../domain/plain-object.ts";
import type { Result } from "../domain/result.ts";
import { fail, flip, fromOption, succeed } from "../domain/result.ts";
import type { UnwritableRoute, ValuePart } from "./invalid-route-values.ts";

/** The two halves of a route's values. */
export type Half = "path" | "query";

/** What a caller passes when a half has no values. */
const noValues: PlainObject = {};

/**
 * A value of an object's own, if it has one. `undefined` means that it has
 * none, and `null` is a value.
 */
export const valueAt = (object: PlainObject, name: string): Option<unknown> =>
  Object.hasOwn(object, name) && object[name] !== undefined
    ? some(object[name])
    : none();

const refusePart = (part: ValuePart): Result<never, UnwritableRoute> =>
  fail({ _tag: "InvalidValues", part });

/** Checks what a caller passes as the values of a route. */
export const admitValues = (
  values: unknown,
): Result<PlainObject, UnwritableRoute> => {
  const isHalf = (name: string | symbol) => name === "path" || name === "query";
  return isPlainObject(values) && ownNames(values).every(isHalf)
    ? succeed(values)
    : refusePart("values");
};

/** One half of a route's values, which may be left out. */
export const admitHalf =
  (half: Half, declared: ReadonlyArray<string>) =>
  (values: PlainObject): Result<PlainObject, UnwritableRoute> => {
    const found = values[half] === undefined ? noValues : values[half];
    return isPlainObject(found)
      ? refuseUndeclared(half, declared, found)
      : refusePart(half);
  };

/** A value for a name that the route does not have would be lost. */
const refuseUndeclared = (
  half: Half,
  declared: ReadonlyArray<string>,
  values: PlainObject,
): Result<PlainObject, UnwritableRoute> => {
  const known = new Set<string | symbol>(declared);
  const isUndeclared = (name: string | symbol) => !known.has(name);
  const undeclared = (name: string | symbol): UnwritableRoute => ({
    _tag: "UndeclaredValue",
    part: half,
    name: String(name),
  });
  return pipe(
    fromNullishOr(ownNames(values).find(isUndeclared)),
    map(undeclared),
    fromOption(() => values),
    flip,
  );
};
