import type {
  Joined,
  NoQuery,
  Part,
  QueryPart,
  Route,
  WithDescription,
} from "./route-types.ts";
import type { CheckJoin, Refused } from "./route-name-types.ts";

/**
 * This key exists only in types. It says whether a route ends with a slash,
 * so that the types of its pattern and its URLs can say it too. A route
 * whose type omits this key has no known ending.
 */
declare const trailingSlash: unique symbol;

/** The mark of a route that ends with a slash. */
export interface Closed {
  readonly [trailingSlash]: true;
}

/** The mark of a route that has no slash at its end, unless it is `/`. */
export interface Open {
  readonly [trailingSlash]: false;
}

/**
 * Whether a route ends with a slash, or `boolean` if its type does not say it.
 * A program can lose the mark with a type of its own, as in
 * `const users: Route<["users"], NoQuery> = withTrailingSlash(...)`.
 */
export type IsClosed<R> = R extends Closed
  ? true
  : R extends Open
    ? false
    : boolean;

/**
 * A route that was described with names of the type `string`. TypeScript does
 * not know which values it has, so each of them has the type `unknown`.
 */
export type LooseRoute = Route<
  ReadonlyArray<Part>,
  Readonly<Record<string, QueryPart>>
>;

/** The path and the query that a program wrote for a route. */
export type DescriptionOf<R> = FoundDescription<WithDescription<R>>;

type FoundDescription<R> =
  R extends Route<infer Path, infer Query>
    ? { readonly path: Path; readonly query: Query }
    : never;

/** Gives the first type the mark of the second one, if that has one. */
type EndingAs<R, End> =
  IsClosed<End> extends true
    ? R & Closed
    : IsClosed<End> extends false
      ? R & Open
      : R;

/** The route `/` has its slash already, so its type stays as it is. */
export type WithTrailingSlash<R> = R extends unknown
  ? CloseDescription<R, DescriptionOf<R>>
  : never;

type CloseDescription<R, Description> = Description extends {
  readonly path: infer Path extends ReadonlyArray<Part>;
  readonly query: infer Query extends object;
}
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
