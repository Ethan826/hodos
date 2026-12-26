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

/** Why values do not give the text of a route. */
export type UnwritableRoute = TaggedUnion<{
  InvalidValues: { part: ValuePart };
  UndeclaredValue: { part: "path" | "query"; name: string };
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

/** Why a text does not give the values of a route. */
export type UnreadableRoute =
  | NotText
  | TaggedUnion<{
      Fragment: { index: number };
      ControlCharacter: { index: number };
      InvalidPath: { reason: InvalidPath<"url"> };
      NoMatch: object;
      InvalidPathValue: { name: string; expected: string };
      InvalidEncoding: { index: number };
      InvalidQuery: { failures: NonEmpty<UnreadableParameter> };
      UnknownParameter: object;
      OtherSpelling: object;
    }>;
