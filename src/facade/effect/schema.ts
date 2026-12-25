import {
  Effect,
  Formatter,
  Schema,
  SchemaIssue,
  SchemaTransformation,
  flow,
  pipe,
} from "effect";
import type { InvalidPath } from "../../format/invalid-path.ts";
import type { InvalidSegment } from "../../domain/invalid-segment.ts";
import type { AnyPath, Path } from "../../domain/path.ts";
import { isPath } from "../../domain/path.ts";
import type { Result } from "../../domain/result.ts";
import { mapError } from "../../domain/result.ts";
import type { Segment } from "../../domain/segment.ts";
import { isSegment, textOf } from "../../domain/segment.ts";
import type { Anchor, Endpoint, Target } from "../../domain/target.ts";
import type { Reader } from "../../format/parse.ts";
import { toResult } from "./result.ts";

/** A schema whose decoded value is a path and whose encoded value is text. */
export type PathFromString<
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
> = Schema.decodeTo<Schema.declare<Path<T, A, E>>, Schema.String>;

/** A schema whose decoded value is one name and whose encoded value is text. */
export type SegmentFromString<T extends Target> = Schema.decodeTo<
  Schema.declare<Segment<T>>,
  Schema.String
>;

/** One target's strict reader and its writer, which undo each other. */
interface TextFormat<T extends Target> {
  readonly target: T;
  readonly parse: Reader<T>;
  readonly render: (path: AnyPath<T>) => string;
}

/** Makes the `PathFromString` of a target. */
export const pathFromStringIn =
  <T extends Target>({ target, parse, render }: TextFormat<T>) =>
  <A extends Anchor, E extends Endpoint<T>>(
    anchor: A,
    endpoint: E,
  ): PathFromString<T, A, E> => {
    const isValue = isPath(target, anchor, endpoint);
    const value = Schema.declare(isValue, {
      expected: [target, anchor, endpoint, "path"].join(" "),
    });
    const read = (text: string) => parse(anchor, endpoint, text);
    return pipe(
      Schema.String,
      Schema.decodeTo(
        value,
        SchemaTransformation.transformEffect({
          decode: flow(read, decoded),
          encode: flow(render, Effect.succeed),
        }),
      ),
    );
  };

/** Makes the `SegmentFromString` of a target from its name rules. */
export const segmentFromStringIn = <T extends Target>(
  target: T,
  admit: (text: string) => Result<Segment<T>, InvalidSegment<T>>,
): SegmentFromString<T> => {
  const value = Schema.declare(isSegment(target), {
    expected: [target, "segment"].join(" "),
  });
  return pipe(
    Schema.String,
    Schema.decodeTo(
      value,
      SchemaTransformation.transformEffect({
        decode: flow(admit, decoded),
        encode: flow(textOf, Effect.succeed),
      }),
    ),
  );
};

/** Hands a result to a schema, with the failure written into its issue. */
const decoded = <A, T extends Target>(
  result: Result<A, InvalidPath<T> | InvalidSegment<T>>,
): Effect.Effect<A, SchemaIssue.Issue> =>
  pipe(result, mapError(issueOf), toResult, Effect.fromResult);

/**
 * The failure as a schema issue. Its message holds the fields of the failure,
 * which hold no refused text except the names `.` and `..`.
 */
const issueOf = (failure: object): SchemaIssue.Issue =>
  new SchemaIssue.InvalidValue({ message: Formatter.format(failure) });
