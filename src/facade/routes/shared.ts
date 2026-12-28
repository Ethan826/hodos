import type { AnyConversion } from "../../domain/conversion.ts";
import { pipe } from "../../domain/flow.ts";
import type { AnyRoute } from "../../domain/route.ts";
import type {
  WithoutQuery,
  WithTrailingSlash,
} from "../../domain/route-end-types.ts";
import type { Param, ValueOf } from "../../domain/route-types.ts";
import type { ConversionFault } from "../../format/conversion-faults.ts";
import {
  notARouteFailure,
  trialFailure,
} from "../../format/public-route-failure.ts";
import type { RouteParts } from "../../format/route-parts.ts";
import { partsOfRoute } from "../../format/route-parts.ts";
import { toSafe } from "../safe-result.ts";
import { routeDataOrThrow } from "./route-or-throw.ts";
import { close, tryConversion, withoutParameters } from "./typed.ts";

// These exports have the same result and error types in each routes entry.

export { list, optional } from "../../domain/combined-conversions.ts";
export type {
  AnyConversion,
  Conversion,
  List,
  Optional,
  Presence,
  Sealed,
  Shape,
} from "../../domain/conversion.ts";
export type { AnyRoute } from "../../domain/route.ts";
export type { LooseRoute } from "../../domain/route-end-types.ts";
export type {
  Param,
  Part,
  QueryPart,
  Route,
  RouteValues,
} from "../../domain/route-types.ts";
export { conversion, transform } from "../../format/conversion.ts";
export { pair } from "../../format/pair.ts";
export type { Functions, Reading } from "../../format/conversion.ts";
export type { ConversionFault } from "../../format/conversion-faults.ts";
export {
  boolean,
  instant,
  integer,
  number,
  oneOf,
  text,
} from "../../format/conversions.ts";
export type { RouteInput } from "../../format/route-input.ts";
export type { RoutePart, RouteParts } from "../../format/route-parts.ts";
export type { RouteUrl } from "../../format/route-url-type.ts";
export type { PatternOf } from "../../format/route-pattern-type.ts";
export type { LenientRouteValues } from "./typed.ts";

/**
 * Names a parameter of a path, for the list that `route` takes. In
 * `route(["users", param("user_id", integer)])` the second name of the path,
 * the `7` of `/users/7`, is a whole number called `user_id`.
 *
 * A name starts with a letter from `A` to `Z`, in either case, or `_`, and
 * goes on with those and digits, because routers read no others in the same
 * way. The conversion is one of a single value that has to be there, so
 * `list` and `optional` are for the query only.
 */
export const param = <
  const Name extends string,
  C extends AnyConversion<"single", "required">,
>(
  name: Name,
  as: C,
): Param<Name, C> => ({ name, as });

/**
 * Gives the same route with a slash at the end, as in `/users/`. Without this,
 * a route has no slash there. To a server, `/users` and `/users/` are two
 * URLs, and a route reads only its own. The route `/`, which is `route([])`,
 * stays as it is.
 */
export const withTrailingSlash = <R extends AnyRoute>(
  route: R,
): WithTrailingSlash<R> => pipe(close(route), toRoute, routeDataOrThrow);

/**
 * Gives the same route with no query parameters. The query is the part of a
 * URL after `?`, as in `/search?q=tea`. `append` keeps the parameters of both
 * routes, so use this first when the longer route should not have them.
 */
export const withoutQuery = <R extends AnyRoute>(route: R): WithoutQuery<R> =>
  pipe(withoutParameters(route), toRoute, routeDataOrThrow);

/**
 * Gives the names in a route's path and whether it ends with a slash, as plain
 * data. Use it to write the route in a form that `pattern` does not, such as
 * the `[user_id]` of Next.js.
 *
 * @example
 * ```ts
 * parts(route(["users", param("user_id", integer)]))
 * // {
 * //   path: [
 * //     { kind: "fixed", name: "users" },
 * //     { kind: "parameter", name: "user_id" },
 * //   ],
 * //   hasTrailingSlash: false,
 * // }
 * ```
 */
export const parts = (route: AnyRoute): RouteParts =>
  pipe(partsOfRoute(route), toRoute, routeDataOrThrow);

/**
 * Tries a conversion of your own on some values, for a test of your program.
 * It writes each value into a query and reads it back, and gives a list of the
 * values that were refused or came back changed. An empty list means that all
 * of them passed.
 *
 * Hodos cannot find such a fault when it writes a URL, because it does not know
 * when two of your values are the same. Here it compares lists item by item, a
 * `pair` half by half, dates by their time and everything else with `===`. For
 * other objects, such as those that `transform` makes, pass a function that
 * compares two values.
 *
 * It checks the query only. In a path, a route also refuses a value whose text
 * is empty, `.` or `..`, or has a slash.
 *
 * It throws a plain `Error` for what it cannot try. The `cause` has the code
 * `InvalidConversion` for something that is not a conversion,
 * `MisplacedConversion` for one that no query can have, `NotAList` for values
 * that are not a list or have a hole, and `NotAFunction` for a comparison that
 * is not a function. Only `undefined` leaves out the comparison. The checks
 * run in this order (values, comparison, conversion).
 *
 * @example
 * ```ts
 * const price = conversion<number>({
 *   read: text => ({ success: true, data: Number(text) }),
 *   write: value => value.toFixed(2),
 * });
 * conversionFaults(price, [1, 1.005]);
 * // [{ problem: "changed", value: 1.005, read: 1 }]
 * ```
 */
export const conversionFaults = <C extends AnyConversion>(
  checked: C,
  values: ReadonlyArray<ValueOf<C>>,
  equals?: (left: ValueOf<C>, right: ValueOf<C>) => boolean,
): ReadonlyArray<ConversionFault<ValueOf<C>>> =>
  pipe(tryConversion(checked, values, equals), toFaults, routeDataOrThrow);

const toRoute = /* @__PURE__ */ toSafe(notARouteFailure);
const toFaults = /* @__PURE__ */ toSafe(trialFailure);
