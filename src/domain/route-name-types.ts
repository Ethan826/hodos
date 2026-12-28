import type { AnyConversion } from "./conversion.ts";
import type { Param, Part, QueryPart, SharedNames } from "./route-types.ts";

// These types refuse a wrong name while a program is written. They know only
// names written as literals. `route-names.ts` has the full rules, which run
// when the route is described, and those decide.

/**
 * A refusal that an editor shows. No value has this type, so the message of
 * the compiler contains the reason.
 */
export interface Refused<Reason extends string> {
  readonly "Hodos refuses this": Reason;
}

/**
 * The names that every object has, because `Object.prototype` has them. The
 * program reads the same list from JavaScript itself, in `route-names.ts`.
 * A type cannot do that, so the names are repeated here, and a test in
 * `route-entry-types.test.ts` compares the two lists.
 */
export type InheritedName =
  | "__defineGetter__"
  | "__defineSetter__"
  | "__lookupGetter__"
  | "__lookupSetter__"
  | "__proto__"
  | "constructor"
  | "hasOwnProperty"
  | "isPrototypeOf"
  | "propertyIsEnumerable"
  | "toLocaleString"
  | "toString"
  | "valueOf";

/** The digits of ASCII. */
export type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

type LetterRow1 = "a" | "b" | "c" | "d" | "e" | "f" | "g" | "h" | "i" | "j";
type LetterRow2 = "k" | "l" | "m" | "n" | "o" | "p" | "q" | "r" | "s" | "t";
type LetterRow3 = "u" | "v" | "w" | "x" | "y" | "z";
type Small = LetterRow1 | LetterRow2 | LetterRow3;

/** The letters of ASCII. */
export type Letter = Small | Uppercase<Small>;

/**
 * What a parameter name can begin with. The rule could also ask whether
 * `Lowercase<First>` is a small letter, but `Lowercase` of the Kelvin sign
 * (U+212A, which looks like a K) is `k`, and routers refuse that sign.
 */
type Head = Letter | "_";

/** Whether every character is an ASCII letter, a digit or `_`. */
type Tail<Text extends string> = Text extends `${infer First}${infer Rest}`
  ? First extends Head | Digit
    ? Tail<Rest>
    : false
  : true;

/**
 * Whether a path parameter may have this name. `user_id` and `_a1` may. An
 * empty name, `1a`, `user-id`, `é` and `constructor` may not.
 */
type IsIdentifier<Name extends string> = Name extends InheritedName
  ? false
  : Name extends `${infer First}${infer Rest}`
    ? First extends Head
      ? Tail<Rest>
      : false
    : false;

/** An empty name and the names that lead to this folder or the one above. */
type Dotted = "" | "." | "..";

/** A name with a slash or a backslash would be two names in a URL. */
type Slashed = `${string}/${string}` | `${string}\\${string}`;

/**
 * Keeps a fixed name, such as `"users"`. It refuses only the faults that a
 * literal type can show: an empty name, `.`, `..` and both slashes. A name
 * with a control character or half of a surrogate pair compiles, and is
 * refused when the route is described.
 */
type CheckFixed<Name extends string> = string extends Name
  ? Refused<"a name that is not a literal">
  : Name extends Dotted | Slashed
    ? Refused<"a fixed name">
    : Name;

/** Keeps a parameter, `Whole`, if its name is right and not in `Seen`. */
type CheckName<Name extends string, Seen, Whole> = string extends Name
  ? Refused<"a name that is not a literal">
  : Name extends Seen
    ? Refused<"a repeated name">
    : IsIdentifier<Name> extends true
      ? Whole
      : Refused<"a parameter name">;

/** Checks one item of a path: a fixed name, or a parameter. */
type CheckPart<P, Seen> = P extends string
  ? CheckFixed<P>
  : P extends Param<infer Name, AnyConversion>
    ? CheckName<Name, Seen, P>
    : never;

/** The name of a parameter. A fixed name gives none. */
type NameOf<P> = P extends Param<infer Name, AnyConversion> ? Name : never;

/**
 * Checks the path from left to right. Each step carries earlier names in
 * `Seen` and the checked tuple in `Done`. Returning the next step directly
 * lets TypeScript check long tuples without nested type instantiations.
 */
export type CheckPath<
  Path extends ReadonlyArray<Part>,
  Seen = never,
  Done extends ReadonlyArray<unknown> = readonly [],
> = Path extends readonly [
  infer First,
  ...infer Rest extends ReadonlyArray<Part>,
]
  ? CheckPath<
      Rest,
      Seen | NameOf<First>,
      readonly [...Done, CheckPart<First, Seen>]
    >
  : Done;

/** Whether a text is one or more ASCII digits, such as `"12"`. */
type AllDigits<Text extends string> = Text extends `${infer First}${infer Rest}`
  ? First extends Digit
    ? Rest extends ""
      ? true
      : AllDigits<Rest>
    : false
  : false;

/**
 * Whether a query parameter may have this name. `tag[]` and `sort-by` may.
 * An empty name, digits alone and `constructor` may not. Half of a surrogate
 * pair compiles, and is refused when the route is described.
 */
type IsQueryName<Name> = Name extends "" | InheritedName
  ? false
  : Name extends string
    ? AllDigits<Name> extends true
      ? false
      : true
    : false;

/** Keeps a conversion, `Whole`, if its name is right. */
type CheckQueryName<Name, Whole> =
  IsQueryName<Name> extends true
    ? Whole extends QueryPart
      ? Whole
      : Refused<"a value that is not a conversion">
    : Refused<"a parameter name">;

/** Checks each name of a query, and that its value is a conversion. */
export type CheckQuery<Q> = {
  readonly [Name in keyof Q]: CheckQueryName<Name, Q[Name]>;
};

/**
 * Refuses a second route that shares a parameter name with the first, in the
 * path or in the query. `append` takes `second: B & CheckJoin<A, B>`, so the
 * compiler reports the call. `Joined` alone cannot do that, because a result
 * of the type `never` is no error.
 */
export type CheckJoin<First, Second> = [SharedNames<First, Second>] extends [
  never,
]
  ? unknown
  : Refused<"a route that shares a parameter name with the first">;
