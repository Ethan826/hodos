import { pipe } from "../../domain/flow.ts";
import type { AnyRoute } from "../../domain/route.ts";
import type { RouteValues } from "../../domain/route-types.ts";
import type {
  UnreadableRoute,
  UnwritableRoute,
} from "../../format/coded-route-failure.ts";
import {
  urlFailure,
  valuesFailure,
} from "../../format/public-route-failure.ts";
import type { RouteInput } from "../../format/route-input.ts";
import { renderRoute } from "../../format/route-render.ts";
import type { RouteUrl } from "../../format/route-url-type.ts";
import type { SafeResult } from "../safe-result.ts";
import { toSafe } from "../safe-result.ts";
import { routeDataOrThrow } from "./route-or-throw.ts";
import type { LenientRouteValues } from "./typed.ts";
import { read, readLenient, writeUrl } from "./typed.ts";

// The functions that write and read a URL. The input can be wrong at any time,
// so each has a form that returns the failure.

/**
 * Writes the URL of a route from its values, or says why it cannot. The result
 * is a path and a query, such as `/users/7?page=2`, with no server before it.
 * Hodos does all the escaping, so pass each value as it is: `"a b"` and not
 * `"a%20b"`.
 *
 * `path` or `query` can be left out if nothing in it is required, and an
 * optional value can be left out or be `undefined`. A value for a name that the
 * route does not declare is refused, so a misspelled name cannot disappear.
 * Values belong in plain objects, as `{}` makes them. An instance of a class is
 * refused.
 *
 * Whatever this writes, `parse` reads back as the same values. A conversion of
 * your own has to undo what it writes for that. See `conversionFaults`.
 * There is no form that throws.
 */
export const safeRender = <R extends AnyRoute>(
  described: R,
  values: RouteInput<NoInfer<R>>,
): SafeResult<string, UnwritableRoute> =>
  pipe(renderRoute(described, values), toUrl);

/**
 * Writes the URL of a route from its values, or says why it cannot. The result
 * is a path and a query, such as `/users/7?page=2`, with no server before it.
 * Pass each value as it is. For example, Hodos escapes `"a b"` to `"a%20b"`.
 *
 * `path` or `query` can be left out if nothing in it is required, and an
 * optional value can be left out or be `undefined`. A value for a name that the
 * route does not declare is refused, so a misspelled name cannot disappear.
 * Values belong in plain objects, as `{}` makes them. An instance of a class is
 * refused.
 *
 * A refusal gives the same failure as `safeRender`. Whatever this writes,
 * `parse` reads back as the same values when each conversion undoes what
 * it writes. See `conversionFaults` for testing your own conversions.
 * There is no form that throws.
 *
 * With `route(["users", param("id", integer)])`, a successful result has the
 * type `/users/${number}`. See `RouteUrl` for cases where the type is wider
 * than the URLs the route writes.
 */
export const safeRenderUrl = <R extends AnyRoute>(
  described: R,
  values: RouteInput<NoInfer<R>>,
): SafeResult<RouteUrl<R>, UnwritableRoute> =>
  pipe(writeUrl(described, values), toUrl);

/**
 * Reads exactly the URL that `safeRender` writes for some values, and gives
 * the values. Pass the path and the query, such as `/users/7?page=2`, with no
 * server before them and no `#` after them.
 *
 * Every other spelling is refused: parameters in another order, a parameter
 * that the route does not declare, such as `utm_source`, a `+` for a space, or
 * `%61` for `a`. So one page has one URL. Use the result for a decision about
 * access. For links from other places use `safeParseLenient`.
 */
export const safeParse = <R extends AnyRoute>(
  described: R,
  url: string,
): SafeResult<RouteValues<R>, UnreadableRoute> =>
  pipe(read(described, url), toValues);

/**
 * Reads a URL as `safeParse` does and gives the values. Throws a plain `Error`
 * for any other URL. Its `cause` is the failure that `safeParse` returns, and
 * its message has only the codes. An absent optional value has no key.
 */
export const parse = <R extends AnyRoute>(
  described: R,
  url: string,
): RouteValues<R> => pipe(safeParse(described, url), routeDataOrThrow);

/**
 * Reads a URL that something else may have written, such as a form or a link in
 * a mail. It takes the parameters of the query in any order, needless and
 * lowercase escapes, a `+` or `%20` for a space, `?a` for an empty text, and
 * empty pieces such as `&&`.
 *
 * Parameters that the route does not declare come back in `unknown`, as pairs
 * in the order of the URL. Some names mean something special as the key of an
 * object, such as `__proto__`, so look before you make an object of them.
 *
 * It still refuses a parameter that occurs twice and is no list, a bad value of
 * an optional parameter, a broken escape, a `#`, and another path or another
 * end of the path. For a decision about access use the values that this gives,
 * and never the text of the URL.
 *
 * To send a visitor to the exact URL, pass `path` and `query` of the result to
 * `safeRender`.
 */
export const safeParseLenient = <R extends AnyRoute>(
  described: R,
  url: string,
): SafeResult<LenientRouteValues<R>, UnreadableRoute> =>
  pipe(readLenient(described, url), toValues);

/**
 * Reads a URL as `safeParseLenient` does and gives the values. Throws a plain
 * `Error` for a URL that it refuses. Its `cause` is the failure that
 * `safeParseLenient` returns, and its message has only the codes.
 */
export const parseLenient = <R extends AnyRoute>(
  described: R,
  url: string,
): LenientRouteValues<R> =>
  pipe(safeParseLenient(described, url), routeDataOrThrow);

const toUrl = /* @__PURE__ */ toSafe(valuesFailure);
const toValues = /* @__PURE__ */ toSafe(urlFailure);
