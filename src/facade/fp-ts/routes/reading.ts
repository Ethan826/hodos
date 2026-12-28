import type { Either } from "fp-ts/lib/Either.js";
import type { AnyRoute } from "../../../domain/route.ts";
import type { RouteValues } from "../../../domain/route-types.ts";
import type {
  UnreadableRoute,
  UnwritableRoute,
} from "../../../format/invalid-route-values.ts";
import type { RouteInput } from "../../../format/route-input.ts";
import { renderRoute } from "../../../format/route-render.ts";
import type { RouteUrl } from "../../../format/route-url-type.ts";
import type { LenientRouteValues } from "../../routes/typed.ts";
import { read, readLenient, writeUrl } from "../../routes/typed.ts";
import { toEither } from "../either.ts";

/**
 * Writes the URL of a route from its values, or says why it cannot. The result
 * is a path with any query, such as `/users/7?page=2`, with no server.
 * Pass each value as it is. For example, Hodos escapes `"a b"` to `"a%20b"`.
 *
 * It takes the route first and waits for the values.
 *
 * `path` or `query` can be left out if nothing in it is required, and an
 * optional value can be left out or be `undefined`. A value for a name that the
 * route does not declare is refused, so a misspelled name cannot disappear.
 * Values belong in plain objects, as `{}` makes them. An instance of a class is
 * refused.
 *
 * Whatever this writes, `parse` reads back as the same values. A conversion of
 * your own has to undo what it writes for that. See `conversionFaults`.
 * An exception from your conversion reaches the caller.
 *
 * Reports failures in fp-ts's `Either` with `_tag`.
 */
export const render =
  <R extends AnyRoute>(described: R) =>
  (values: RouteInput<R>): Either<UnwritableRoute, string> =>
    toEither(renderRoute(described, values));

/**
 * Writes the URL of a route from its values, or says why it cannot. The result
 * is a path with any query, such as `/users/7?page=2`, with no server.
 * Pass each value as it is. For example, Hodos escapes `"a b"` to `"a%20b"`.
 *
 * It takes the route first and waits for the values.
 *
 * `path` or `query` can be left out if nothing in it is required, and an
 * optional value can be left out or be `undefined`. A value for a name that the
 * route does not declare is refused, so a misspelled name cannot disappear.
 * Values belong in plain objects, as `{}` makes them. An instance of a class is
 * refused.
 *
 * A refusal gives the same failure as `render`. Whatever this writes,
 * `parse` reads back as the same values when each conversion undoes what
 * it writes. See `conversionFaults` for testing your own conversions.
 * An exception from your conversion reaches the caller.
 *
 * With `route(["users", param("id", integer)])`, a successful result has the
 * type `/users/${number}`. See `RouteUrl` for cases where the type is wider
 * than the URLs the route writes.
 *
 * Reports failures in fp-ts's `Either` with `_tag`.
 */
export const renderUrl =
  <R extends AnyRoute>(described: R) =>
  (values: RouteInput<R>): Either<UnwritableRoute, RouteUrl<R>> =>
    toEither(writeUrl(described, values));

/**
 * Reads exactly the URL that `render` writes for some values, and gives the
 * values. Pass the path and the query, such as `/users/7?page=2`, with no
 * server before them and no `#` after them. An absent optional value has no
 * key.
 *
 * It takes the route first and waits for the URL, for use in a pipe:
 * `pipe(url, parse(user))`.
 *
 * Every other spelling is refused: parameters in another order, a parameter
 * that the route does not declare, such as `utm_source`, a `+` for a space, or
 * `%61` for `a`. So one page has one URL. For a decision about access use the
 * values that this gives, and never the text of the URL. For links from other
 * places use `parseLenient`. An exception from your conversion reaches the
 * caller.
 *
 * Reports failures in fp-ts's `Either` with `_tag`.
 */
export const parse =
  <R extends AnyRoute>(described: R) =>
  (url: string): Either<UnreadableRoute, RouteValues<R>> =>
    toEither(read(described, url));

/**
 * Reads a URL that something else may have written, such as a form or a link in
 * a mail. It takes the parameters of the query in any order, needless and
 * lowercase escapes, a `+` or `%20` for a space, `?a` for an empty text, and
 * empty pieces such as `&&`.
 *
 * It takes the route first and waits for the URL, for use in a pipe:
 * `pipe(url, parseLenient(user))`.
 *
 * Parameters that the route does not declare come back in `unknown`, as pairs
 * in URL order, including repeats. Some names, such as `__proto__`, have
 * special meaning as object keys. Check the names before using them as keys.
 *
 * It refuses repeated declared parameters unless they are lists. It also
 * refuses a bad optional value, a broken escape, invalid UTF-8, a raw ASCII
 * control character, a `#`, a different path or a different trailing slash.
 * For a decision about access use the values that this gives, and never the
 * text of the URL. An exception from your conversion reaches the caller.
 *
 * To send a visitor to the exact URL, pass `path` and `query` of the result to
 * `render`.
 *
 * Reports failures in fp-ts's `Either` with `_tag`.
 */
export const parseLenient =
  <R extends AnyRoute>(described: R) =>
  (url: string): Either<UnreadableRoute, LenientRouteValues<R>> =>
    toEither(readLenient(described, url));
