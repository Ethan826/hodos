import type { InvalidSegment } from "./invalid-segment.ts";
import type { TaggedUnion } from "./tagged.ts";

/** Why a description does not give a route. */
export type InvalidRoute = TaggedUnion<{
  /** The path is not a list, or the query is not a plain object. */
  InvalidDescription: { part: "path" | "query" };
  InvalidFixedName: { name: string; reason: InvalidSegment<"url"> };
  InvalidParameterName: { name: string };
  /** A value that is not a conversion, or one that cannot be used there. */
  MisplacedConversion: { name: string };
  RepeatedName: { name: string };
  /** The first of two joined routes has a slash at its end. */
  EndsWithSlash: object;
}>;
