import { pipe } from "../domain/flow.ts";
import { findFirstIndex, isList } from "../domain/list.ts";
import type { Option } from "../domain/option.ts";
import { map, match, none, some } from "../domain/option.ts";
import type { PlainObject } from "../domain/plain-object.ts";
import { isPlainObject } from "../domain/plain-object.ts";
import type { Result } from "../domain/result.ts";
import { fail, refuseFault, succeed } from "../domain/result.ts";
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

/** Checks what a caller passes as the values of a route. */
export const admitValues = (
  values: unknown,
): Result<PlainObject, UnwritableRoute> => {
  return isValuesObject(values) && Reflect.ownKeys(values).every(isHalf)
    ? succeed(values)
    : refusePart("values");
};

/** One half of a route's values, which may be left out. */
export const admitHalf =
  (half: Half, declared: ReadonlyArray<string>) =>
  (values: PlainObject): Result<PlainObject, UnwritableRoute> => {
    const admit = (found: unknown) =>
      isValuesObject(found)
        ? refuseUndeclared(half, declared, found)
        : refusePart(half);
    const whenAbsent = () => succeed(noValues);
    return pipe(
      valueAt(values, half),
      match({ onNone: whenAbsent, onSome: admit }),
    );
  };

const isHalf = (name: string | symbol) => name === "path" || name === "query";

/** An array still has items if its prototype was set to null. */
const isValuesObject = (value: unknown): value is PlainObject =>
  !isList(value) && isPlainObject(value);

const refusePart = (part: ValuePart): Result<never, UnwritableRoute> =>
  fail({ _tag: "InvalidValues", part });

/**
 * A value for a name that the route does not have would be lost. Its position
 * follows `Reflect.ownKeys`. For plain objects it lists array-index names
 * such as `"2"` in ascending order, then other string names in the order
 * they were added, then symbols. Non-enumerable keys count too.
 */
const refuseUndeclared = (
  half: Half,
  declared: ReadonlyArray<string>,
  values: PlainObject,
): Result<PlainObject, UnwritableRoute> => {
  const known = new Set<string | symbol>(declared);
  const isUndeclared = (name: string | symbol) => !known.has(name);
  const undeclared = (position: number): UnwritableRoute => ({
    _tag: "UndeclaredValue",
    part: half,
    position,
  });
  const keepValues = () => values;
  return pipe(
    Reflect.ownKeys(values),
    findFirstIndex(isUndeclared),
    map(undeclared),
    refuseFault(keepValues),
  );
};
