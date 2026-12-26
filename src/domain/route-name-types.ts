import type { AnyConversion } from "./conversion.ts";
import type { Param, Part, QueryPart } from "./route-types.ts";

/** A refusal that an editor shows. */
export interface Refused<Reason extends string> {
  readonly "Hodos refuses this": Reason;
}
/** The names that every object has. */
type Inherited =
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
type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";
type LetterRow1 = "a" | "b" | "c" | "d" | "e" | "f" | "g" | "h" | "i" | "j";
type LetterRow2 = "k" | "l" | "m" | "n" | "o" | "p" | "q" | "r" | "s" | "t";
type LetterRow3 = "u" | "v" | "w" | "x" | "y" | "z";
type Small = LetterRow1 | LetterRow2 | LetterRow3;
/** `Lowercase` of the Kelvin sign (U+212A) is `k`, so capitals are listed. */
type Head = Small | Uppercase<Small> | "_";
type Tail<Text extends string> = Text extends `${infer First}${infer Rest}`
  ? First extends Head | Digit
    ? Tail<Rest>
    : false
  : true;
type IsIdentifier<Name extends string> = Name extends Inherited
  ? false
  : Name extends `${infer First}${infer Rest}`
    ? First extends Head
      ? Tail<Rest>
      : false
    : false;
type Dotted = "" | "." | "..";
type Slashed = `${string}/${string}` | `${string}\\${string}`;
type CheckFixed<Name extends string> = string extends Name
  ? Refused<"a name that is not a literal">
  : Name extends Dotted | Slashed
    ? Refused<"a fixed name">
    : Name;
type CheckName<Name extends string, Seen, Whole> = string extends Name
  ? Refused<"a name that is not a literal">
  : Name extends Seen
    ? Refused<"a repeated name">
    : IsIdentifier<Name> extends true
      ? Whole
      : Refused<"a parameter name">;
type CheckPart<P, Seen> = P extends string
  ? CheckFixed<P>
  : P extends Param<infer Name, AnyConversion>
    ? CheckName<Name, Seen, P>
    : never;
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
type AllDigits<Text extends string> = Text extends `${infer First}${infer Rest}`
  ? First extends Digit
    ? Rest extends ""
      ? true
      : AllDigits<Rest>
    : false
  : false;
type IsQueryName<Name> = Name extends "" | Inherited
  ? false
  : Name extends string
    ? AllDigits<Name> extends true
      ? false
      : true
    : false;
type CheckQueryName<Name, Whole> =
  IsQueryName<Name> extends true
    ? Whole extends QueryPart
      ? Whole
      : Refused<"a value that is not a conversion">
    : Refused<"a parameter name">;
/** Checks each name of a query. */
export type CheckQuery<Q> = {
  readonly [Name in keyof Q]: CheckQueryName<Name, Q[Name]>;
};
