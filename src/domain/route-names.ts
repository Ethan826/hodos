import { pipe } from "./flow.ts";
import type { InvalidRoute, NamePlace } from "./invalid-route.ts";
import type { Option } from "./option.ts";
import { fromNullishOr, map } from "./option.ts";
import type { Result } from "./result.ts";
import { fail, flip, fromOption, liftPredicate } from "./result.ts";
import { hasLoneSurrogate } from "./segment-rules.ts";
import { isText } from "./text.ts";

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

/** Checks the common router name rules and excludes Object.prototype names. */
export const admitPathName = (position: number) =>
  liftPredicate(isPathName, invalidName({ part: "path", position }));

/**
 * Checks a query name. `tag[]` and `é` are allowed. An empty name, digits
 * alone, a name from Object.prototype or half of a Unicode surrogate pair
 * is refused. A lone half has no UTF-8 spelling for the writer to escape.
 * A symbol is refused too, because a URL has only texts.
 */
export const admitQueryName =
  (position: number) =>
  (key: string | symbol): Result<string, InvalidRoute> => {
    const invalid = invalidName({ part: "query", position });
    return isText(key)
      ? pipe(key, liftPredicate(isQueryName, invalid))
      : fail(invalid());
  };

/**
 * Refuses names that occur twice, and keeps `value` otherwise. Comparing every
 * pair of names would be slow for a long list, so it sorts them first. If two
 * names are repeated, the failure has the one that sorts first, which can be
 * another one than the first repeat in the description.
 */
export const refuseRepeats =
  <Value>(value: Value) =>
  (names: ReadonlyArray<string>): Result<Value, InvalidRoute> => {
    const unchanged = () => value;
    return pipe(
      firstRepeat(names),
      map(repeatedName),
      fromOption(unchanged),
      flip,
    );
  };

/** The failure of a value that is no conversion at all. */
export const invalidConversionFor = (
  name: string,
): Result<never, InvalidRoute> => fail({ _tag: "InvalidConversion", name });

/** The failure of a conversion that its place does not allow. */
export const misplaced = (name: string): Result<never, InvalidRoute> =>
  fail({ _tag: "MisplacedConversion", name });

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

/** An absent property such as `toString` would still resolve on `{}`. */
const isInherited = (name: string): boolean => inherited.includes(name);

/** Whether a path parameter may have this name. */
const isPathName = (name: string): boolean =>
  identifier.test(name) && !isInherited(name);

/** Whether a query parameter may have this name. */
const isQueryName = (name: string): boolean =>
  !onlyDigits.test(name) && !isInherited(name) && !hasLoneSurrogate(name);

const invalidName = (place: NamePlace) => (): InvalidRoute => ({
  _tag: "InvalidParameterName",
  ...place,
});
