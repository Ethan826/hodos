import { Effect, ManagedRuntime, Schema, pipe } from "effect";
import * as forEffect from "../../src/facade/effect/index.ts";
import type { Target } from "../../src/facade/index.ts";
import type { Table } from "./untyped-calls.fixtures.ts";
import {
  constant,
  listParameter,
  parameter,
  takes,
  takesAny,
} from "./untyped-calls.fixtures.ts";
import {
  anchor,
  directoryPath,
  endpointOf,
  isCollection,
  isEmptyIterable,
  text,
} from "./untyped-parameters.fixtures.ts";
import type { Parameter } from "./untyped-trials.fixtures.ts";

/** Effect's name for a monoid, with a function for a whole list. */
export const reducerOf = (target: Target): Table => {
  const item = directoryPath("left", target);
  const collection = listParameter(
    "collection",
    [item.right],
    { isList: isCollection, itemCode: "NotAPath" },
    isEmptyIterable,
  );
  return {
    initialValue: constant,
    combine: takes([item, directoryPath("right", target)]),
    combineAll: takes([collection]),
  };
};

type AnySchema = Schema.Codec<unknown, unknown, forEffect.Paths>;

/** The one place where this gate runs an Effect, on a POSIX system. */
const runtime = ManagedRuntime.make(forEffect.Paths.layerPosix);

/** Reads a value with a schema, and gives the answer as a `Result`. */
const decodeWith =
  (schema: AnySchema) =>
  (value: unknown): unknown =>
    runtime.runSync(
      pipe(Schema.decodeUnknownEffect(schema)(value), Effect.result),
    );

const isSchema = (value: unknown): value is AnySchema => Schema.isSchema(value);
const decodeName = (exported: unknown): unknown =>
  isSchema(exported) ? decodeWith(exported) : exported;

/** Makes the schema of the two words, and then reads the text with it. */
const decodePath =
  (exported: unknown) =>
  (...words: ReadonlyArray<unknown>): unknown =>
    typeof exported === "function"
      ? decodeName(Reflect.apply(exported, undefined, words))
      : exported;

const refusedBySchema = ({ name, right, isRight }: Parameter) =>
  parameter(name, right, ["SchemaError"], isRight);
const schemaText = refusedBySchema(text);
/** Effect's name and path schemas, including the path schema factory call. */
export const schemasOf = (target: Target): Table => {
  const words = [anchor, endpointOf(target)].map(refusedBySchema);
  return {
    SegmentFromString: takesAny([[[schemaText]]], decodeName),
    PathFromString: takesAny([[words, [schemaText]]], decodePath),
  };
};
