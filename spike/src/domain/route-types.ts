import type { AnyConversion, Presence, Sealed, Shape } from "./conversion.ts";
import type { AnyRoute } from "./route.ts";

/** A parameter that a program describes: its name and its conversion. */
export interface Param<Name extends string, C extends AnyConversion> {
  readonly name: Name;
  readonly as: C;
}

/** One name of a described path: a fixed name, or a parameter. */
export type Part = string | Param<string, AnyConversion<"single", "required">>;

/** What a described query holds for each name. */
export type QueryPart = AnyConversion;

/**
 * Marks a route described without a query. The marker is a function type
 * because query descriptions are plain objects. Types such as `{}` and
 * `object` can hide parameters, as in `const query: object = { q: text }`.
 */
export type NoQuery = (none: never) => never;

/** The query of two routes together. One that was left out adds nothing. */
type JoinedQuery<First, Second> = First extends NoQuery
  ? Second
  : Second extends NoQuery
    ? First
    : First & Second;

/**
 * This key exists only in types. It records the description so TypeScript
 * can recover the names and their conversions from a checked route. A
 * route whose description has been erased cannot regain it by assignment.
 */
declare const described: unique symbol;

/** A checked route, with its description in its type. */
export interface Route<
  in out Path extends ReadonlyArray<Part>,
  in out Query extends object,
> extends AnyRoute {
  readonly [described]: (path: Path, query: Query) => readonly [Path, Query];
}

/**
 * Keeps a known description. A route of the type `AnyRoute` can have any
 * path and query, so a caller who has erased the description gets those types.
 */
export type WithDescription<R> =
  R extends Route<infer Path, infer Query>
    ? Route<Path, Query>
    : R extends AnyRoute
      ? Route<ReadonlyArray<Part>, object>
      : never;

/** Shows a type like `{ a: string } & { b: number }` as one object. */
export type Flat<T> = { readonly [Key in keyof T]: T[Key] };

/**
 * The type of the value that a conversion reads and writes. If only its
 * shape is known, each value has type `unknown`.
 */
export type ValueOf<C> =
  C extends Sealed<infer S extends Shape, Presence, infer A>
    ? ShapedValue<S, A>
    : C extends AnyConversion<infer S>
      ? ShapedValue<S, unknown>
      : never;

/** A list conversion reads and writes a list of its item values. */
type ShapedValue<S extends Shape, A> = S extends "list" ? ReadonlyArray<A> : A;

type OptionalPart = AnyConversion<Shape, "optional">;

/** The names of a query that may be left out. */
export type OptionalNames<Query> = {
  readonly [Name in keyof Query]: Query[Name] extends OptionalPart
    ? Name
    : never;
}[keyof Query];

/** The values of a query that must be there. */
export type RequiredValues<Query> = {
  readonly [Name in Exclude<keyof Query, OptionalNames<Query>>]: ValueOf<
    Query[Name]
  >;
};

/** The values of a path, by the names of its parameters. */
export type PathValues<Path extends ReadonlyArray<Part>> = {
  readonly [P in Exclude<Path[number], string> as P["name"]]: ValueOf<P["as"]>;
};

/** The values that a route reads. An absent value has no key. */
export type RouteValues<R> = ValuesOfDescription<WithDescription<R>>;

type ValuesOfDescription<R> =
  R extends Route<infer Path, infer Query>
    ? {
        readonly path: Flat<PathValues<Path>>;
        readonly query: Flat<
          RequiredValues<Query> & {
            readonly [Name in OptionalNames<Query>]?: ValueOf<Query[Name]>;
          }
        >;
      }
    : never;

/**
 * The names that the compiler knows. A route described with names of the
 * type `string` has only `string`, which could be any name, and gives none.
 */
type KnownName<Name> = Name extends string
  ? string extends Name
    ? never
    : Name
  : never;

/**
 * The parameter names that two routes share, in the path or in the query. A
 * name in the path of one and in the query of the other is not shared,
 * because the two parts of a route's values are apart.
 */
export type SharedNames<First, Second> = SharedDescriptionNames<
  WithDescription<First>,
  WithDescription<Second>
>;

type SharedDescriptionNames<First, Second> =
  First extends Route<infer Path, infer Query>
    ? Second extends Route<infer Next, infer NextQuery>
      ? | (KnownName<keyof PathValues<Path>>
            & KnownName<keyof PathValues<Next>>)
        | (KnownName<keyof Query> & KnownName<keyof NextQuery>)
      : never
    : never;

/**
 * The route that two routes make together. There is none if they share a
 * parameter name. Without that rule, a query with `page` as a list in one
 * route and as a number in the other would get the type of both at once.
 */
export type Joined<First, Second> = JoinDescriptions<
  WithDescription<First>,
  WithDescription<Second>
>;

type JoinDescriptions<First, Second> = [
  SharedDescriptionNames<First, Second>,
] extends [never]
  ? First extends Route<infer Path, infer Query>
    ? Second extends Route<infer Next, infer NextQuery>
      ? Route<readonly [...Path, ...Next], JoinedQuery<Query, NextQuery>>
      : never
    : never
  : never;
