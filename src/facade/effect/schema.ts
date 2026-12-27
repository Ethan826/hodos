import {
  Effect,
  Formatter,
  Result as EffectResult,
  Schema,
  SchemaIssue,
  SchemaTransformation,
  flow,
  pipe,
} from "effect";
import type { InvalidSegment } from "../../domain/invalid-segment.ts";
import type { AnyPath, Path } from "../../domain/path.ts";
import { isPath } from "../../domain/path.ts";
import type { Result } from "../../domain/result.ts";
import type { Segment } from "../../domain/segment.ts";
import { isSegment, textOf } from "../../domain/segment.ts";
import type { Anchor, Endpoint, Target } from "../../domain/target.ts";
import { isPathWord } from "../../format/expected-word.ts";
import type { Reader } from "../../format/parse.ts";
import type { Paths } from "./paths.ts";
import { toResult } from "./result.ts";

/**
 * A native schema gets its spelling from `Paths`. POSIX, Windows and URL
 * schemas have fixed grammars and need no service.
 */
type TextServices<T extends Target> = T extends "native" ? Paths : never;

/**
 * Decodes text to a path and encodes the path to text. When the target is
 * `"native"`, both operations require the program to supply `Paths`.
 */
export type PathFromString<
  T extends Target,
  A extends Anchor,
  E extends Endpoint<T>,
> = Schema.decodeTo<
  Schema.declare<Path<T, A, E>>,
  Schema.String,
  TextServices<T>,
  TextServices<T>
>;

/** A schema whose decoded value is one name and whose encoded value is text. */
export type SegmentFromString<T extends Target> = Schema.decodeTo<
  Schema.declare<Segment<T>>,
  Schema.String
>;

/** One target's strict reader and its writer, which undo each other. */
interface TextFormat<T extends Exclude<Target, "native">> {
  readonly target: T;
  readonly parse: Reader<T>;
  readonly render: (path: AnyPath<T>) => string;
}

/** Reads and writes text as work that can need services. */
interface TextCodec<T extends Target> {
  readonly target: T;
  readonly decode: <A extends Anchor, E extends Endpoint<T>>(
    anchor: A,
    endpoint: E,
  ) => (
    text: string,
  ) => Effect.Effect<Path<T, A, E>, SchemaIssue.Issue, TextServices<T>>;
  readonly encode: (
    path: AnyPath<T>,
  ) => Effect.Effect<string, SchemaIssue.Issue, TextServices<T>>;
}

/** Makes the `PathFromString` of a target from a reader and a writer. */
export const pathFromStringWith =
  <T extends Target>({ target, decode, encode }: TextCodec<T>) =>
  <A extends Anchor, E extends Endpoint<T>>(
    anchor: A,
    endpoint: E,
  ): PathFromString<T, A, E> => {
    // A wrong word comes from outside, and a message must not repeat it.
    const words = [anchor, endpoint].filter(isPathWord);
    const value = Schema.declare(isPath(target, anchor, endpoint), {
      expected: [target, ...words, "path"].join(" "),
    });
    return pipe(
      Schema.String,
      Schema.decodeTo(
        value,
        SchemaTransformation.transformEffect({
          decode: decode(anchor, endpoint),
          encode,
        }),
      ),
    );
  };

/** Makes the `PathFromString` of a target that needs no service. */
export const pathFromStringIn = <T extends Exclude<Target, "native">>({
  target,
  parse,
  render,
}: TextFormat<T>) => {
  const decode =
    <A extends Anchor, E extends Endpoint<T>>(anchor: A, endpoint: E) =>
    (text: string) =>
      pipe(parse(anchor, endpoint, text), fromCoreResult);
  return pathFromStringWith<T>({
    target,
    decode,
    encode: flow(render, Effect.succeed),
  });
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
        decode: flow(admit, fromCoreResult),
        encode: flow(textOf, Effect.succeed),
      }),
    ),
  );
};

/** Lifts an Effect result and formats any refusal as a schema issue. */
export const toSchemaEffect = <A, F extends object>(
  result: EffectResult.Result<A, F>,
): Effect.Effect<A, SchemaIssue.Issue> =>
  pipe(result, EffectResult.mapError(issueOf), Effect.fromResult);

const fromCoreResult = <A, F extends object>(result: Result<A, F>) =>
  pipe(result, toResult, toSchemaEffect);

/**
 * Formats the failure fields as a schema issue. Hodos readers keep only
 * the names `.` and `..` as refused text in those fields.
 */
const issueOf = (failure: object): SchemaIssue.Issue =>
  new SchemaIssue.InvalidValue({ message: Formatter.format(failure) });
