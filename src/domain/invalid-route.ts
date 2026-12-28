import type { InvalidText } from "./invalid-text.ts";
import type { TaggedUnion } from "./tagged.ts";

/**
 * Where a refused name is. `position` is its index in the list of the path,
 * or among the query's own names in the order of `Reflect.ownKeys`, from 0.
 * The refused name itself is left out, because a failure can end up in a
 * log and the name may come from someone else.
 */
export interface NamePlace {
  readonly part: "path" | "query";
  readonly position: number;
}

/** Why a description does not give a route. A `name` in it is a valid one. */
export type InvalidRoute = TaggedUnion<{
  /**
   * The path is not a list of texts and parameters, or it has a hole or a
   * named property. Or the query is not a plain object.
   */
  InvalidDescription: { part: "path" | "query" };
  InvalidFixedName: InvalidText<"url">;
  InvalidParameterName: NamePlace;
  /** Not a conversion, or one made without its two functions or its texts. */
  InvalidConversion: { name: string };
  /** A conversion that cannot be used there, such as a list in a path. */
  MisplacedConversion: { name: string };
  RepeatedName: { name: string };
  /** The first of two joined routes has a slash at its end. */
  EndsWithSlash: object;
}>;

/**
 * The input is not a route. TypeScript refuses such a call, but a value of
 * type `any` can still arrive, and so can `structuredClone(route)`, whose
 * copy loses the private key. A route from a second copy of Hodos has another
 * key and is refused too.
 */
export type NotARoute = TaggedUnion<{ NotARoute: object }>;
