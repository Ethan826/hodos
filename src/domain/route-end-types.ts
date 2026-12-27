import type { QueryPart, Joined, NoQuery, Part, Route } from "./route-types.ts";
import type { CheckJoin, Refused } from "./route-name-types.ts";

/**
 * This key exists only in types. It marks a route that ends with a slash, so
 * that the type of its pattern can end with one too.
 */
declare const trailingSlash: unique symbol;

/** The mark of a route that ends with a slash. */
export interface Closed {
  readonly [trailingSlash]?: true;
}

/** Whether the type of a route says that it ends with a slash. */
export type IsClosed<R> = typeof trailingSlash extends keyof R ? true : false;

/**
 * A route that was described with names of the type `string`. TypeScript does
 * not know which values it has, so each of them has the type `unknown`.
 */
export type LooseRoute = Route<
  ReadonlyArray<Part>,
  Readonly<Record<string, QueryPart>>
>;

/** The path and the query that a program wrote for a route. */
export type DescriptionOf<R> =
  R extends Route<infer Path, infer Query>
    ? { readonly path: Path; readonly query: Query }
    : never;

/** Marks the first type as closed if the second one is. */
type EndingAs<R, End> = IsClosed<End> extends true ? R & Closed : R;

/** The route `/` has its slash already, so its type stays as it is. */
export type WithTrailingSlash<R> =
  R extends Route<infer Path, infer Query>
    ? Path extends readonly []
      ? R
      : Route<Path, Query> & Closed
    : never;

/** The same path, with its slash if it has one, and no query. */
export type WithoutQuery<R> = EndingAs<
  Route<DescriptionOf<R>["path"], NoQuery>,
  R
>;

/** The route that two routes make. It ends as the second one does. */
export type Appended<First, Second> = EndingAs<Joined<First, Second>, Second>;

/**
 * What the second route has to be for a first one. No route can follow a slash
 * at the end, and two routes cannot share a parameter name.
 */
export type Following<First, Second> =
  IsClosed<First> extends true
    ? Refused<"a first route that ends with a slash">
    : CheckJoin<First, Second>;

/**
 * What `append(second)` gives for the route before it in a pipe. TypeScript
 * works out the type of that route only if its parameter has no other
 * condition, so a slash at its end or a shared name is refused in the type of
 * the result.
 */
export type AppendedAfter<First, Second> =
  unknown extends Following<First, Second>
    ? Appended<First, Second>
    : Following<First, Second>;
