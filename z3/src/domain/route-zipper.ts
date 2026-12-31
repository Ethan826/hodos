import type { AnyConversion } from "./conversion.ts";
import type { LooseRoute, Open } from "./route-end-types.ts";
import type { CheckPath, Refused } from "./route-name-types.ts";
import type { PathPiece } from "./route-pieces.ts";
import type { NoQuery, Param, Part, Route } from "./route-types.ts";
import type { way, Zipper } from "./zipper.ts";

// The types that let a zipper over routes remember the names by which a
// program moved, so that the route to the focus has the types of its values.
// They exist only for the compiler. The program carries nothing more.

/** The names on the way from the top to the focus, as a program wrote them. */
export type Way = ReadonlyArray<Part>;

/**
 * A zipper over routes whose way TypeScript knows. For example, after moves to
 * `"users"` and to `userId`, `W` is `readonly ["users", typeof userId]`. A
 * zipper whose way is not known is a plain `Zipper<RouteName, A>`, and every
 * `RouteZipper` can be used as one.
 *
 * `in out W` requires exactly that way. Without it, a zipper at `"me"` could
 * pass as one at `"me"` or `userId`, and its route would promise a value that
 * it does not have.
 */
export interface RouteZipper<in out W extends Way, out A> extends Zipper<
  PathPiece,
  A
> {
  readonly [way]: (names: W) => W;
}

/**
 * The zipper below `W` after a move to `Name`. The way is kept only for a type
 * that stands for one name. For `string`, `"a" | "b"`, or `never`, the result
 * is a plain zipper.
 */
export type Entered<W extends Way, A, Name> = [Name] extends [never]
  ? Zipper<PathPiece, A>
  : [Name] extends [OneName<Name>]
    ? RouteZipper<readonly [...W, Name], A>
    : Zipper<PathPiece, A>;

/** The zipper above the end of `W`. There is none above the top. */
export type Raised<W extends Way, A> = W extends readonly [
  ...infer Above extends Way,
  Part,
]
  ? RouteZipper<readonly [...Above], A>
  : never;

/** The zipper at `W` after its last name became `Name`. The top has none. */
export type Renamed<W extends Way, A, Name> = W extends readonly [
  ...infer Above extends Way,
  Part,
]
  ? Entered<Above, A, Name>
  : never;

/**
 * Any zipper, as an argument of a function that keeps the way. `W` is the mark
 * of a way, or `unknown` if the zipper has none. TypeScript always reads it
 * from the zipper. So a program cannot get a way by writing one in the type of
 * the result.
 */
export interface Waiting<N, A, W> extends Zipper<N, A> {
  readonly [way]?: W;
}

/** The way in a mark, and `never` if there is none. */
type WayIn<Mark> = Mark extends (names: infer W extends Way) => infer Same
  ? [Same] extends [W]
    ? W
    : never
  : never;

/** The kind of zipper that `Waiting<N, A, W>` was, with values of type `B`. */
export type Given<N, B, W> = [WayIn<W>] extends [never]
  ? Zipper<N, B>
  : RouteZipper<WayIn<W>, B>;

/** What a move down gives, for the zipper that `Waiting<N, A, W>` was. */
export type GivenEntered<N, A, W, Name> = [WayIn<W>] extends [never]
  ? Zipper<N, A>
  : Entered<WayIn<W>, A, Name>;

/** What a move up gives, for the zipper that `Waiting<N, A, W>` was. */
export type GivenRaised<N, A, W> = [WayIn<W>] extends [never]
  ? Zipper<N, A>
  : Raised<WayIn<W>, A>;

/** What a new name gives, for the zipper that `Waiting<N, A, W>` was. */
export type GivenRenamed<N, A, W, Name> = [WayIn<W>] extends [never]
  ? Zipper<N, A>
  : Renamed<WayIn<W>, A, Name>;

/** The route to the focus, as exact as the type of the zipper is. */
export type RouteOf<Z> =
  Z extends RouteZipper<infer W, unknown>
    ? Route<W, NoQuery> & Open
    : LooseRoute;

/** Refuses a zipper whose way has a parameter name twice. */
export type CheckWay<Z> =
  Z extends RouteZipper<infer W, unknown>
    ? W extends CheckPath<W>
      ? unknown
      : Refused<"a way on which a parameter name occurs twice">
    : unknown;

/** Any parameter that a path can have. */
type AnyParam = Param<string, AnyConversion>;

/**
 * Marks a second parameter in a list of entries as refused, as far as the list
 * is written out from its start. TypeScript knows the entries before a spread
 * list, such as the first two in `[[id, leaf], [slug, leaf], ...others]`. It
 * leaves the others to the check that `routeTree` makes when it runs.
 */
export type CheckEntries<
  Entries,
  HasParameter = false,
  Done extends ReadonlyArray<unknown> = readonly [],
> = Entries extends readonly [infer First, ...infer Rest]
  ? CheckEntries<
      Rest,
      IsParameterEntry<First> extends true ? true : HasParameter,
      readonly [...Done, CheckEntry<First, HasParameter>]
    >
  : Done extends readonly []
    ? Entries
    : Entries extends ReadonlyArray<unknown>
      ? readonly [...Done, ...Entries]
      : Entries;

/** Refuses an entry if it and a preceding entry are both parameters. */
type CheckEntry<Entry, HasParameter> =
  IsParameterEntry<Entry> extends true
    ? HasParameter extends true
      ? Refused<"a second parameter beside another one">
      : Entry
    : Entry;

/** Whether the name of an entry is a parameter for certain. */
type IsParameterEntry<Entry> = Entry extends readonly [infer Name, unknown]
  ? [Name] extends [AnyParam]
    ? true
    : false
  : false;

/**
 * Keeps a type that stands for one name and gives `never` for others.
 * `Entered` checks `never` separately because it is assignable to every type.
 */
type OneName<Name> = IsOneName<Name> extends true ? Name & Part : never;

/**
 * Whether a type stands for exactly one name: a literal text, or a parameter
 * whose name is a literal. For `never`, the result is `never`.
 */
type IsOneName<Name> =
  IsUnion<Name> extends false
    ? Name extends string
      ? IsLiteral<Name>
      : Name extends Param<infer Text, AnyConversion>
        ? IsOneText<Text>
        : false
    : false;

/** A union of literal strings still stands for several names. */
type IsOneText<Text extends string> =
  IsUnion<Text> extends false ? IsLiteral<Text> : false;

/**
 * Whether a type is a union. It compares each member with the whole type. For
 * `"a" | "b"` neither member accepts the whole union, so the result is `true`.
 * A single literal gives `false`, and so does `any`, which `IsLiteral` refuses.
 * `never` has no member to compare, so it gives `never`.
 */
type IsUnion<Type, Whole = Type> = Type extends unknown
  ? [Whole] extends [Type]
    ? false
    : true
  : never;

/**
 * Whether a name type is a single text literal, after ruling out unions.
 * The record `{ "/": 1 }` lacks the required property for a name like `"a"`.
 * No name has a slash. For `string`, `page-${string}`, and `any`, no specific
 * property is required, so the record fits and the check gives `false`.
 */
type IsLiteral<Text extends string> =
  { readonly "/": 1 } extends Readonly<Record<Text, 1>> ? false : true;
