import type {
  Flat,
  OptionalNames,
  PathValues,
  RequiredValues,
  Route,
  ValueOf,
} from "../domain/route-types.ts";

type QueryInput<Query> = Flat<
  RequiredValues<Query> & {
    readonly [Name in OptionalNames<Query>]?: ValueOf<Query[Name]> | undefined;
  }
>;

/** An object that may have no names at all. */
type Closed<T> = [keyof T] extends [never]
  ? Readonly<Record<string, never>>
  : T;

/** A half may be left out when nothing in it is required. */
type Half<Name extends string, T> = object extends T
  ? Partial<Readonly<Record<Name, Closed<T>>>>
  : Readonly<Record<Name, T>>;

/** The values that a route writes. An optional one may be `undefined`. */
export type RouteInput<R> =
  R extends Route<infer Path, infer Query>
    ? Flat<Half<"path", PathValues<Path>> & Half<"query", QueryInput<Query>>>
    : never;
