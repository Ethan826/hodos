import { pipe } from "../domain/flow.ts";
import type { Option } from "../domain/option.ts";
import { fromNullishOr, map, match, none, some } from "../domain/option.ts";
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
 * Reads an own property once so a getter supplies the same value for the
 * presence check and the write. `undefined` means absent. `null` is a value.
 */
export const valueAt = (object: PlainObject, name: string): Option<unknown> => {
  if (!Object.hasOwn(object, name)) return none();
  const value = object[name];
  return value === undefined ? none() : some(value);
};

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
    const admit = (found: unknown) =>
      isPlainObject(found)
        ? refuseUndeclared(half, declared, found)
        : refusePart(half);
    const whenAbsent = () => succeed(noValues);
    return pipe(
      valueAt(values, half),
      match({ onNone: whenAbsent, onSome: admit }),
    );
  };

/** A value for a name that the route does not have would be lost. */
const refuseUndeclared = (
  half: Half,
  declared: ReadonlyArray<string>,
  values: PlainObject,
): Result<PlainObject, UnwritableRoute> => {
  const known = new Set<string | symbol>(declared);
  const undeclaredAt = (name: string | symbol, position: number) =>
    known.has(name) ? [] : [position];
  const [first] = ownNames(values).flatMap(undeclaredAt);
  const undeclared = (position: number): UnwritableRoute => ({
    _tag: "UndeclaredValue",
    part: half,
    position,
  });
  return pipe(
    fromNullishOr(first),
    map(undeclared),
    fromOption(() => values),
    flip,
  );
};
