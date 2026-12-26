import { flow, pipe } from "./flow.ts";
import type { InvalidRoute } from "./invalid-route.ts";
import type { Option } from "./option.ts";
import { fromNullishOr, map } from "./option.ts";
import type { Result } from "./result.ts";
import { fail, flip, fromOption, liftPredicate } from "./result.ts";
import { hasLoneSurrogate } from "./segment-rules.ts";

/**
 * A parameter name that Express, Fastify, Hono, React Router, Effect and
 * URLPattern all read: a letter or `_`, then letters, digits and `_`.
 */
const identifier = /^[A-Za-z_][A-Za-z0-9_]*$/u;

/** JavaScript moves a name of digits to the front of an object. */
const onlyDigits = /^[0-9]*$/u;

/** The names that every object has, such as `constructor`. */
const inherited = Object.getOwnPropertyNames(Object.prototype);

/** Whether an absent value of this name would read as a function. */
const isInherited = (name: string): boolean => inherited.includes(name);

/** Whether a path parameter may have this name. */
const isPathName = (name: string): boolean =>
  identifier.test(name) && !isInherited(name);

/** Whether a query parameter may have this name. */
const isQueryName = (name: string): boolean =>
  !onlyDigits.test(name) && !isInherited(name) && !hasLoneSurrogate(name);

const invalidName = (name: string): InvalidRoute => ({
  _tag: "InvalidParameterName",
  name,
});

/** Checks the name of a path parameter. */
export const admitPathName = /* @__PURE__ */ liftPredicate(
  isPathName,
  invalidName,
);

/** Checks the name of a query parameter. */
export const admitQueryName = /* @__PURE__ */ liftPredicate(
  isQueryName,
  invalidName,
);

/** Refuses a list in which a name is twice, in n log n steps. */
export const refuseRepeats =
  <Value>(value: Value) =>
  (names: ReadonlyArray<string>): Result<Value, InvalidRoute> =>
    pipe(
      firstRepeat(names),
      map(repeatedName),
      flow(
        fromOption(() => value),
        flip,
      ),
    );

/** A sorted copy has equal names beside each other. */
const firstRepeat = (names: ReadonlyArray<string>): Option<string> => {
  const sorted = [...names].sort();
  const isRepeated = (name: string, index: number) =>
    name === sorted[index + 1];
  return fromNullishOr(sorted.find(isRepeated));
};

const repeatedName = (name: string): InvalidRoute => ({
  _tag: "RepeatedName",
  name,
});

/** The failure of a value that is no conversion for its place. */
export const misplaced = (name: string): Result<never, InvalidRoute> =>
  fail({ _tag: "MisplacedConversion", name });
