import type { AnyConversion, Shape, TextOf } from "../domain/conversion.ts";
import type { DescriptionOf, IsClosed } from "../domain/route-end-types.ts";
import type { NoQuery, Param, Part } from "../domain/route-types.ts";
import type { emptyText } from "./render.ts";
import type { Written } from "./written-text.ts";

type EmptyText = typeof emptyText;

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
type EndOf<HasSlash> = HasSlash extends true ? "/" : EmptyText;

/** A path of unknown length ends in `string`, whatever its last names are. */
type PathText<
  Path extends ReadonlyArray<Part>,
  End extends string,
  Done extends string = EmptyText,
> = Path extends readonly []
  ? `${Done}${End}`
  : Path extends readonly [
        infer First,
        ...infer Rest extends ReadonlyArray<Part>,
      ]
    ? PathText<Rest, End, AddName<Done, NameText<First>>>
    : Done extends EmptyText
      ? `/${string}`
      : `${Done}${string}`;

/**
 * The names that must be present and use a required conversion. An empty
 * record fits `Pick<Query, Name>` when the name can be absent, as with an
 * optional property or a query typed as `Record<string, QueryPart>`.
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
  ? EmptyText
  : [CertainNames<Query>] extends [never]
    ? EmptyText | `?${string}`
    : `?${string}`;

/**
 * The type of the URLs that a route writes, such as `/users/${number}`,
 * `"/edit" | "/view"` or `/s?${string}`. Use it for a parameter that takes only
 * the URLs of one route: `(url: RouteUrl<typeof user>) => void`.
 *
 * The type can include URLs the route would never write.
 *
 * - `${string}` also stands for texts with a slash, so `/users/${string}`
 *   includes `/users/7/edit`.
 * - A name that is escaped, such as `a b`, and a value of `text`, `number`,
 *   `instant`, `pair` or your own conversion are `string`. A conversion that
 *   `transform` makes in a pipe keeps the type of the one inside.
 * - A `oneOf` with an escaped choice gives `string` for the whole set.
 *   When several names offer a set of choices, the type keeps the first
 *   set. A path of unknown length ends in `${string}`.
 * - A required query parameter gives a suffix of `?${string}`. The
 *   suffix is optional when all parameters are optional, or when their
 *   names are hidden, as in a query of type `{}` or `object`. Leaving out the
 *   query description or calling `withoutQuery` gives only the path.
 * - A route type that hides whether the path ends with a slash includes
 *   both endings. The root path has a single slash.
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
