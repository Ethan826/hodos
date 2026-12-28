import type { AnyConversion, Shape, TextOf } from "../domain/conversion.ts";
import type { DescriptionOf, IsClosed } from "../domain/route-end-types.ts";
import type { NoQuery, Param, Part } from "../domain/route-types.ts";
import type { Written } from "./written-text.ts";

/** The type of one name of a path, such as `users` or `${number}`. */
type NameText<P> = P extends string
  ? Written<P>
  : P extends Param<string, infer C>
    ? TextOf<C>
    : string;

/** Whether a type has more than one member, as `"a" | "b"` has. */
type IsUnion<T, Whole = T> = T extends Whole
  ? [Whole] extends [T]
    ? false
    : true
  : never;

/**
 * Adds a name after `Done`. TypeScript writes out every combination of two
 * unions, and gives up at 100,000. Three parameters with 50 texts each make
 * 125,000, so only the first union of a path is kept.
 */
type AddName<Done extends string, Name extends string> =
  true extends IsUnion<Done>
    ? true extends IsUnion<Name>
      ? `${Done}/${string}`
      : `${Done}/${Name}`
    : `${Done}/${Name}`;

/**
 * What a path has after its last name. It is both if the type of the route
 * does not say how it ends, because then `HasSlash` is `boolean`.
 */
type EndOf<HasSlash> = HasSlash extends true ? "/" : "";

/** A path of unknown length ends in `string`, whatever its last names are. */
type PathText<
  Path extends ReadonlyArray<Part>,
  End extends string,
  Done extends string = "",
> = Path extends readonly []
  ? `${Done}${End}`
  : Path extends readonly [
        infer First,
        ...infer Rest extends ReadonlyArray<Part>,
      ]
    ? PathText<Rest, End, AddName<Done, NameText<First>>>
    : Done extends ""
      ? `/${string}`
      : `${Done}${string}`;

/**
 * The names of a query that are certain to be written. An object with no
 * names fits the type of a name alone if the description can lack the name,
 * as in `Record<string, Conversion<string>>`.
 */
type CertainNames<Query> = {
  readonly [Name in keyof Query]-?: Readonly<
    Record<string, never>
  > extends Pick<Query, Name>
    ? never
    : Query[Name] extends AnyConversion<Shape, "required">
      ? Name
      : never;
}[keyof Query];

/**
 * The type of a query with its `?`. A type cannot say in which order the
 * names of an object stand, so the parameters are not spelled out.
 */
type QueryText<Query> = Query extends NoQuery
  ? ""
  : [CertainNames<Query>] extends [never]
    ? "" | `?${string}`
    : `?${string}`;

/**
 * The type of the URLs that a route writes, such as `/users/${number}`,
 * `"/edit" | "/view"` or `/s?${string}`. Use it for a parameter that takes only
 * the URLs of one route: `(url: RouteUrl<typeof user>) => void`.
 *
 * It can be wider than what Hodos writes, and says `string` where it does not
 * know more:
 *
 * - `${string}` also stands for texts with a slash, so `/users/${string}`
 *   includes `/users/7/edit`.
 * - A name that is escaped, such as `a b`, and a value of `text`, `number`,
 *   `instant`, `pair` or your own conversion are `string`. A conversion that
 *   `transform` makes in a pipe keeps the type of the one inside.
 * - The parameters of a query are not spelled out.
 * - If two parameters of a path have a set of texts, only the first set is.
 * - A query that TypeScript was not told about, as one of the type `{}` or
 *   `object`, may or may not write a `?`, and the type has both. So leave the
 *   query out if there is none, and do not pass `{}`.
 * - The same is true of the slash at the end, if a type of your own hides it.
 *
 * TypeScript gives an error for a fixed name or a choice of about 1,000
 * characters.
 */
export type RouteUrl<R> =
  DescriptionOf<R> extends {
    readonly path: infer Path extends ReadonlyArray<Part>;
    readonly query: infer Query;
  }
    ? Path extends readonly []
      ? `/${QueryText<Query>}`
      : `${PathText<Path, EndOf<IsClosed<R>>>}${QueryText<Query>}`
    : never;
