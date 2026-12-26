import { flow, pipe } from "./flow.ts";
import type { InvalidRoute } from "./invalid-route.ts";
import type { Option } from "./option.ts";
import { fromNullishOr, map } from "./option.ts";
import type { Result } from "./result.ts";
import { fail, flip, fromOption, liftPredicate } from "./result.ts";
import { hasLoneSurrogate } from "./segment-rules.ts";

/**
 * A parameter name that Express, Fastify, Hono, React Router, Effect and
 * URLPattern all read. Start with an ASCII letter or `_`, then use ASCII
 * letters, digits and `_`, as in `user_id`. A hyphen would end the name
 * in some routers.
 */
const identifier = /^[A-Za-z_][A-Za-z0-9_]*$/u;

/**
 * Matches an empty name or one made only of ASCII digits. JavaScript puts
 * integer index keys such as `"2"` before other keys, which could change
 * the order of the written query.
 */
const onlyDigits = /^[0-9]*$/u;

/** Names supplied by Object.prototype, such as `constructor`. */
const inherited = Object.getOwnPropertyNames(Object.prototype);

/** An absent property such as `toString` would still resolve on `{}`. */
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

/** Checks the common router name rules and excludes Object.prototype names. */
export const admitPathName = /* @__PURE__ */ liftPredicate(
  isPathName,
  invalidName,
);

/**
 * Checks a query name. `tag[]` and `é` are allowed. An empty name, digits
 * alone, a name from Object.prototype or half of a Unicode surrogate pair
 * is refused. A lone half has no UTF-8 spelling for the writer to escape.
 */
export const admitQueryName = /* @__PURE__ */ liftPredicate(
  isQueryName,
  invalidName,
);

/** Refuses repeated names using a sort followed by one pass. */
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
