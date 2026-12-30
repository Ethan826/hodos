import type { NamePlace, NotARoute } from "../domain/invalid-route.ts";
import type { InvalidSegment } from "../domain/invalid-segment.ts";
import type { NonEmpty } from "../domain/list.ts";
import type { TaggedUnion } from "../domain/tagged.ts";
import type { NotText } from "../domain/text.ts";
import type { InvalidPath } from "./invalid-path.ts";

/** Which part of a route's values a failure is about. */
export type ValuePart = "values" | "path" | "query";

/**
 * A value that a conversion refused. If the value is an item of a list,
 * `position` is its place among the items of that parameter, from 0.
 */
type RefusedValue =
  | { name: string; expected: string }
  | { name: string; position: number; expected: string };

/** Why one parameter of a query cannot be written. A list has one fault. */
export type UnwritableParameter = TaggedUnion<{
  MissingValue: { name: string };
  EmptyItem: { name: string; position: number };
  UnwritableValue: RefusedValue;
}>;

/**
 * Why values do not give the text of a route. A `name` is one that the route
 * declares. A value that the route does not declare has only its place among
 * the names of that part, because its name can come from someone else.
 */
export type UnwritableRoute =
  | NotARoute
  | TaggedUnion<{
      InvalidValues: { part: ValuePart };
      UndeclaredValue: NamePlace;
      InvalidPathValue:
        | { name: string; expected: string }
        | { name: string; reason: InvalidSegment<"url"> };
      InvalidQuery: { failures: NonEmpty<UnwritableParameter> };
    }>;

/** Why one parameter of a query cannot be read. A list has one fault. */
export type UnreadableParameter = TaggedUnion<{
  MissingParameter: { name: string };
  RepeatedParameter: { name: string };
  EmptyItem: { name: string; position: number };
  InvalidValue: RefusedValue;
}>;

/**
 * Where a URL stops matching a route. A `position` counts the names of the path
 * from 0. The first name that differs is reported before another number of
 * names, and that before the slash at the end, which has no position.
 */
type Mismatch =
  | { problem: "otherName" | "tooShort" | "tooLong"; position: number }
  | { problem: "trailingSlash" };

/** Why a text does not give the values of a route. */
export type UnreadableRoute =
  | NotARoute
  | NotText
  | TaggedUnion<{
      Fragment: { index: number };
      ControlCharacter: { index: number };
      InvalidPath: { reason: InvalidPath<"url"> };
      NoMatch: Mismatch;
      InvalidPathValue: { name: string; expected: string };
      InvalidEncoding: { index: number };
      InvalidQuery: { failures: NonEmpty<UnreadableParameter> };
      UnknownParameter: object;
      OtherSpelling: object;
    }>;
