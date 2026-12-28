import type {
  Flat,
  OptionalNames,
  PathValues,
  RequiredValues,
  Route,
  ValueOf,
  WithDescription,
} from "../domain/route-types.ts";

type QueryInput<Query> = Flat<
  RequiredValues<Query> & {
    readonly [Name in OptionalNames<Query>]?: ValueOf<Query[Name]> | undefined;
  }
>;

/** Uses a record with no possible values for a part with no declared keys. */
type NoValuesIfEmpty<T> = [keyof T] extends [never]
  ? Readonly<Record<string, never>>
  : T;

/**
 * Whether nothing in a half is required. The names of a route can have the type
 * `string`, and then TypeScript cannot tell which of them are, so it asks for
 * none. Hodos checks the values when it writes the URL.
 */
type CanBeEmpty<T> = string extends keyof T
  ? true
  : object extends T
    ? true
    : false;

/** A half may be left out when nothing in it is required. */
type Half<Name extends string, T> =
  CanBeEmpty<T> extends true
    ? Partial<Readonly<Record<Name, NoValuesIfEmpty<T>>>>
    : Readonly<Record<Name, T>>;

/**
 * The values a route writes, grouped into `path` and `query`. Either may
 * be omitted when it has no required properties. An optional property can
 * be passed as `undefined` in either exactOptionalPropertyTypes mode.
 */
export type RouteInput<R> = InputOfDescription<WithDescription<R>>;

type InputOfDescription<R> =
  R extends Route<infer Path, infer Query>
    ? Flat<Half<"path", PathValues<Path>> & Half<"query", QueryInput<Query>>>
    : never;
