import type { AnyConversion } from "../domain/conversion.ts";
import type { DescriptionOf, IsClosed } from "../domain/route-end-types.ts";
import type { Param, Part } from "../domain/route-types.ts";

/** One name as routers write it, such as `users` or `:user_id`. */
type PieceText<P> = P extends string
  ? P
  : P extends Param<infer Name, AnyConversion>
    ? `:${Name}`
    : never;

/**
 * Adds one name at a time to `Text`. Returning the next step directly lets
 * TypeScript write a path of 200 names.
 */
type PathText<
  Path extends ReadonlyArray<unknown>,
  Text extends string = "",
> = Path extends readonly [infer First, ...infer Rest]
  ? PathText<Rest, `${Text}/${PieceText<First>}`>
  : Text;

/**
 * The text of a path. TypeScript gives a list of unknown length the length
 * `number`. The path `/` has no names.
 */
type PatternText<
  Path extends ReadonlyArray<Part>,
  HasTrailingSlash extends boolean,
> = number extends Path["length"]
  ? string
  : Path extends readonly []
    ? "/"
    : HasTrailingSlash extends true
      ? `${PathText<Path>}/`
      : PathText<Path>;

/**
 * The type of a route's pattern, such as `"/users/:user_id"`. It is `string`
 * for a route described with names of the type `string`.
 */
export type PatternOf<R> = PatternText<DescriptionOf<R>["path"], IsClosed<R>>;
