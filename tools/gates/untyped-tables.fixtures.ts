import { Context, Effect, ManagedRuntime, Schema, pipe } from "effect";
import * as forEffect from "../../src/facade/effect/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/index.ts";
import type { Target } from "../../src/facade/index.ts";
import { names } from "../../test/facade/wrong-kinds.ts";
import type { Parameter, Table } from "./untyped-calls.fixtures.ts";
import {
  constant,
  foreign,
  parameter,
  takes,
  takesAny,
} from "./untyped-calls.fixtures.ts";
import {
  added,
  anchor,
  directoryPath,
  endpointOf,
  isEmptyIterable,
  isEmptyList,
  isOneOf,
  letter,
  never,
  path,
  server,
  shareName,
  suffix,
  text,
  texts,
} from "./untyped-parameters.fixtures.ts";

/** The functions with the same arguments in every entry. */
const commonOf = (target: Target): Table => {
  const name = parameter(
    "name",
    names[target],
    ["NotAName"],
    isOneOf([names[target]]),
  );
  const list = parameter(
    "names",
    [names[target]],
    ["NotAList", "NotAName"],
    isEmptyList,
  );
  return {
    segment: takes([text]),
    uploadSegment: takes([text]),
    extension: takes([suffix]),
    directoryFrom: takes([texts]),
    directory: takes([list]),
    file: takes([name]),
    withExtension: takes([added], [name]),
    empty: constant,
  };
};

const readerOf = (target: Target) => takes([anchor, endpointOf(target), text]);
const laterReaderOf = (target: Target) =>
  takes([anchor, endpointOf(target)], [text]);

const share = takes([server, shareName]);
/** The functions that only one of the targets has. */
const ownOf = (target: Exclude<Target, "native">): Table => {
  const render = takes([path("path", { target })]);
  if (target === "url") return { render, root: constant };
  if (target === "win32") {
    const rootOf = takes([path("path", { target })]);
    return { render, drive: takes([letter]), share, rootOf };
  }
  const relative = path("path", { target: "win32", anchor: "rel" });
  return { render, root: constant, fromWin32: takes([relative]) };
};

const nativePath = path("path", { target: "native" });
const rootOf = takes([nativePath]);

/** The safe forms take what the plain forms take. */
const withSafeForms = (table: Table, plain: ReadonlyArray<string>): Table => {
  const safeForm = (name: string) => {
    const row = table[name];
    const safeName = "safe" + name.charAt(0).toUpperCase() + name.slice(1);
    return row === undefined ? [] : [[safeName, row] as const];
  };
  return { ...table, ...Object.fromEntries(plain.flatMap(safeForm)) };
};

const fallible = [
  "segment",
  "uploadSegment",
  "extension",
  "directoryFrom",
  "parse",
  "parseLenient",
  "share",
];

const readersOf = (target: Target): Table => ({
  parse: readerOf(target),
  parseLenient: readerOf(target),
});
const laterReadersOf = (target: Target): Table => ({
  parse: laterReaderOf(target),
  parseLenient: laterReaderOf(target),
});

type Concrete = Exclude<Target, "native">;
const mainTarget = (target: Concrete) =>
  withSafeForms(
    { ...commonOf(target), ...ownOf(target), ...readersOf(target) },
    fallible,
  );
const mainService = withSafeForms(
  { ...commonOf("native"), ...readersOf("native"), rootOf },
  fallible,
);

const child = path("child", { target: "posix", anchor: "rel" });
const base = path("base", { target: "posix", endpoint: "dir" });
const anyPath = takes([path("path", {})]);
const anyName = parameter(
  "name",
  names.posix,
  ["NotAName"],
  isOneOf(Object.values(names)),
);
const left = path("left", { target: "posix" });
const right = path("right", { target: "posix" });

/** What every entry exports beside its targets. */
const shared: Table = {
  anchorOf: anyPath,
  endpointOf: anyPath,
  segmentsOf: anyPath,
  targetOf: anyPath,
  textOf: takes([anyName]),
  equals: takes([left, right]),
  append: takesAny([[[base, child]], [[child], [base]]]),
};

/** Effect's name for a monoid, with a function for a whole list. */
const reducerOf = (target: Target): Table => {
  const item = directoryPath("left", target);
  const collection = parameter(
    "collection",
    [item.right],
    ["NotAList", "NotAPath"],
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
const schemasOf = (target: Target): Table => {
  const words = [anchor, endpointOf(target)].map(refusedBySchema);
  return {
    SegmentFromString: takesAny([[[schemaText]]], decodeName),
    PathFromString: takesAny([[words, [schemaText]]], decodePath),
  };
};

const effectTarget = (target: Concrete): Table => ({
  ...commonOf(target),
  ...ownOf(target),
  ...readersOf(target),
  ...schemasOf(target),
  ReducerAppend: reducerOf(target),
});

/** A path service of the Effect or neverthrow entry. */
const service: Table = {
  ...commonOf("native"),
  ...readersOf("native"),
  render: takes([nativePath]),
  rootOf,
};
const effectService: Table = {
  ...service,
  ReducerAppend: reducerOf("native"),
};

const instancesOf = (target: Target): Table => ({
  EqPath: {
    equals: takes([path("left", { target }), path("right", { target })]),
  },
  MonoidDirectory: {
    empty: constant,
    concat: takes([
      directoryPath("left", target),
      directoryPath("right", target),
    ]),
  },
});

const fpTsTarget = (target: Concrete): Table => ({
  ...commonOf(target),
  ...ownOf(target),
  ...laterReadersOf(target),
  ...instancesOf(target),
});

/** The environment of an fp-ts `Reader`, which each native call needs. */
const provider = parameter(
  "provider",
  forFpTs.PosixPathsProvider,
  ["NotAPathsService"],
  never,
);
const nativeReader = takes([anchor, endpointOf("native")], [text], [provider]);
const fpTsNative: Table = {
  ...commonOf("native"),
  ...instancesOf("native"),
  parse: nativeReader,
  parseLenient: nativeReader,
  render: takes([nativePath], [provider]),
  rootOf,
};

const targetsWith = (tableOf: (target: Concrete) => Table): Table => ({
  posix: tableOf("posix"),
  win32: tableOf("win32"),
  url: tableOf("url"),
});

const neverthrowTarget = (target: Concrete): Table => ({
  ...commonOf(target),
  ...ownOf(target),
  ...readersOf(target),
});

/** The table of each entry, by its name under `exports` in package.json. */
export const tables = {
  ".": {
    ...shared,
    ...targetsWith(mainTarget),
    posixPaths: { ...mainService, safeRender: takes([nativePath]) },
    win32Paths: { ...mainService, safeRender: takes([nativePath]) },
  },
  "./effect": {
    ...shared,
    ...targetsWith(effectTarget),
    native: schemasOf("native"),
    posixPaths: effectService,
    win32Paths: effectService,
    Paths: foreign(Context.isKey),
  },
  "./fp-ts": {
    ...shared,
    ...targetsWith(fpTsTarget),
    native: fpTsNative,
    PosixPathsProvider: constant,
    Win32PathsProvider: constant,
  },
  "./neverthrow": {
    ...shared,
    ...targetsWith(neverthrowTarget),
    posixPaths: service,
    win32Paths: service,
  },
} satisfies Readonly<Record<string, Table>>;
