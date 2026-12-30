import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import { compileText, projectConfig } from "./compiler-fixture.ts";
import { repository } from "./lint-fixtures.ts";

const path = "test/facade/adapter-probe.ts";
const adapters = ["effect", "fp-ts", "neverthrow"] as const;
const shared =
  "AbsoluteRoot Anchor AnyPath CommonPathFault DirectoryEndpoint DotName "
  + "DriveLetter Endpoint Extension FileEndpoint InvalidExtension InvalidPath "
  + "InvalidSegment InvalidShare InvalidText InvalidUploadSegment NativeRoot "
  + "NativeTarget NoRoot Path RefusedText Segment Target UnwritablePath "
  + "WindowsRoot "
  + "anchorOf append endpointOf equals posix segmentsOf targetOf "
  + "textOf url win32";
const specific = {
  effect:
    "RelativeDirectory "
    + "NativePaths PathFromString Paths SegmentFromString native posixPaths "
    + "win32Paths",
  "fp-ts":
    "RelativeDirectory "
    + "PathsService PosixPathsProvider Win32PathsProvider native",
  neverthrow: "NativePaths posixPaths win32Paths",
};
const adapterFile = (adapter: string) =>
  join(repository, "src/facade", adapter, "index.ts");

await test("adapter modules declare exactly the approved names", () => {
  const { options } = projectConfig("test/tsconfig.json");
  const compiler = ts.createProgram(adapters.map(adapterFile), options);
  const checker = compiler.getTypeChecker();
  for (const adapter of adapters) {
    const source = compiler.getSourceFile(adapterFile(adapter));
    assert.ok(source);
    const module = checker.getSymbolAtLocation(source);
    assert.ok(module);
    const names = checker
      .getExportsOfModule(module)
      .map(symbol => symbol.getName());
    assert.equal(
      names.sort().join(" "),
      (shared + " " + specific[adapter]).split(" ").sort().join(" "),
      adapter,
    );
  }
});

const source = "../../src/facade/";
const imports = [
  `import type * as Main from "${source}index.ts"`,
  'import type { Exact } from "../../tools/gates/exact.ts"',
  "type Tagged<Failure> = {",
  '  readonly [Key in keyof Failure as Key extends "code" ? "_tag" : Key]:',
  '    Key extends "reason" ? Tagged<Failure[Key]> : Failure[Key]',
  "}",
];
const failures = ["InvalidSegment", "InvalidText", "InvalidPath"];
const plainFailures = [
  "InvalidExtension",
  "InvalidShare",
  "InvalidUploadSegment",
  "UnwritablePath",
];
const targets = ["posix", "win32", "url", "native"] as const;
const targetFailures = targets.flatMap(target =>
  failures.map(name => `${name}<"${target}">`),
);
const values = [
  "anchorOf",
  "append",
  "endpointOf",
  "equals",
  "segmentsOf",
  "targetOf",
  "textOf",
];
const packages = {
  effect: 'import type { Result } from "effect"',
  "fp-ts": 'import type { Either } from "fp-ts/lib/Either.js"',
  neverthrow: 'import type { Result } from "neverthrow"',
};
const check = (actual: string, expected: string) =>
  `true satisfies Exact<${actual}, ${expected}>`;
const answerType = (adapter: (typeof adapters)[number]) => {
  switch (adapter) {
    case "effect":
      return "Result.Result<A, Tagged<F>>";
    case "fp-ts":
      return "Either<Tagged<F>, A>";
    case "neverthrow":
      return "Result<A, F>";
  }
};

const memberChecks = (
  adapter: (typeof adapters)[number],
  target: (typeof targets)[number],
  member: string,
) => {
  const type = `"${target}"`;
  const value = `typeof Adapter.${member}`;
  const main = `typeof Main.${member}`;
  const endpoint = target === "url" ? '"noTrailingSlash"' : '"file"';
  const pathType = `Main.Path<${type}, "abs", ${endpoint}>`;
  const read = `Answer<${pathType}, Main.InvalidPath<${type}>>`;
  const arguments_ = `anchor: "abs", endpoint: ${endpoint}`;
  const supplied =
    member === "native" ? `(services: Adapter.PathsService) => ${read}` : read;
  const reader =
    adapter === "fp-ts"
      ? `(${arguments_}) => (text: string) => ${supplied}`
      : `(${arguments_}, text: string) => ${read}`;
  const parse = (method: string) =>
    check(`${value}.${method}<"abs", ${endpoint}>`, reader);
  return [
    parse("parse"),
    parse("parseLenient"),
    check(
      `${value}.segment`,
      `(text: string) => Answer<Main.Segment<${type}>, `
        + `Main.InvalidSegment<${type}>>`,
    ),
    check(
      `${value}.uploadSegment`,
      `(text: string) => Answer<Main.Segment<${type}>, `
        + "Main.InvalidUploadSegment>",
    ),
    check(
      `${value}.extension`,
      "(text: string) => Answer<Main.Extension, Main.InvalidExtension>",
    ),
    check(
      `${value}.directoryFrom`,
      `(texts: ReadonlyArray<string>) => Answer<Main.Path<${type}, "rel", `
        + `Main.DirectoryEndpoint<${type}>>, Main.InvalidText<${type}>>`,
    ),
    ...(member === "native"
      ? []
      : [
          check(`${value}.directory`, `${main}.directory`),
          check(`${value}.file`, `${main}.file`),
          check(`${value}.empty`, `${main}.empty`),
          check(`${value}.withExtension`, `${main}.withExtension`),
        ]),
  ];
};

const targetChecks = (
  adapter: (typeof adapters)[number],
  target: (typeof targets)[number],
) => {
  if (target !== "native") return memberChecks(adapter, target, target);
  if (adapter === "fp-ts") return memberChecks(adapter, target, "native");
  return [
    ...memberChecks(adapter, target, "posixPaths"),
    ...memberChecks(adapter, target, "win32Paths"),
  ];
};

for (const adapter of adapters) {
  await test(adapter + " exports exact failures and adapter signatures", () => {
    const expected = (name: string) =>
      adapter === "neverthrow" ? `Main.${name}` : `Tagged<Main.${name}>`;
    const lines = [
      ...imports,
      packages[adapter],
      `import type * as Adapter from "${source}${adapter}/index.ts"`,
      `type Answer<A, F> = ${answerType(adapter)}`,
      ...[...plainFailures, ...targetFailures].map(name =>
        check(`Adapter.${name}`, expected(name)),
      ),
      ...values.map(name =>
        check(`typeof Adapter.${name}`, `typeof Main.${name}`),
      ),
      ...targets.flatMap(target => targetChecks(adapter, target)),
    ];
    assert.deepEqual(compileText(lines.join("\n"), path), []);
  });
}

await test("each path entry gives the parts of a failure one shape", () => {
  const partChecks = (target: (typeof targets)[number]) => {
    const path = `Neverthrow.InvalidPath<"${target}">`;
    const common = `CommonPathFault<"${target}">`;
    const refused = `RefusedText<"${target}">`;
    return [
      check(
        `Neverthrow.${common}`,
        `Exclude<${path}, { readonly code: "InvalidEncoding" }>`,
      ),
      check(
        `Neverthrow.${refused}`,
        `Omit<Extract<${path}, { readonly code: "InvalidName" }>, "code">`,
      ),
      check(`Main.${common}`, `Neverthrow.${common}`),
      check(`Main.${refused}`, `Neverthrow.${refused}`),
      check(`Effect.${common}`, `Tagged<Neverthrow.${common}>`),
      check(`Effect.${refused}`, `Tagged<Neverthrow.${refused}>`),
      check(`FpTs.${common}`, `Effect.${common}`),
      check(`FpTs.${refused}`, `Effect.${refused}`),
    ];
  };
  const lines = [
    ...imports,
    `import type * as Effect from "${source}effect/index.ts"`,
    `import type * as FpTs from "${source}fp-ts/index.ts"`,
    `import type * as Neverthrow from "${source}neverthrow/index.ts"`,
    ...targets.flatMap(partChecks),
  ];
  assert.deepEqual(compileText(lines.join("\n"), path), []);
});

const effectService = [
  'import { Effect } from "effect"',
  `import { Paths } from "${source}effect/index.ts"`,
  "const program = Effect.gen(function* () {",
  "  const paths = yield* Paths",
  '  return yield* Effect.fromResult(paths.parse("abs", "file", "/data"))',
  "})",
];
const fpTsService = [
  'import { pipe } from "fp-ts/lib/function.js"',
  'import { flatMap, right } from "fp-ts/lib/ReaderEither.js"',
  'import type { ReaderEither } from "fp-ts/lib/ReaderEither.js"',
  'import type { Exact } from "../../tools/gates/exact.ts"',
  `import { native, PosixPathsProvider } from "${source}fp-ts/index.ts"`,
  `import type { PathsService } from "${source}fp-ts/index.ts"`,
  'interface Request { readonly "hodos/PathsService": string }',
  "const request: ReaderEither<Request, never, string> = service =>",
  '  right(service["hodos/PathsService"])(service)',
  'const program = pipe(request, flatMap(native.parse("abs", "file")))',
  "true satisfies Exact<Parameters<typeof program>[0], Request & PathsService>",
];

await test("an Effect program needs a Paths layer when run", () => {
  const code = effectService.join("\n") + "\n";
  assert.deepEqual(compileText(code + "Effect.runSync(program)", path), [
    { code: 2379, line: effectService.length + 1 },
  ]);
  assert.deepEqual(
    compileText(
      code + "Effect.runSync(Effect.provide(program, Paths.layerPosix))",
      path,
    ),
    [],
  );
});

await test("an fp-ts program needs both declared services when run", () => {
  const code = fpTsService.join("\n") + "\n";
  const request = '{ "hodos/PathsService": "/data" }';
  assert.deepEqual(compileText(code + `program(${request})`, path), [
    { code: 2345, line: fpTsService.length + 1 },
  ]);
  assert.deepEqual(
    compileText(
      code
        + 'program({ ...PosixPathsProvider, "hodos/PathsService": "/data" })',
      path,
    ),
    [],
  );
});

const nativeSchemaImports = [
  'import { Effect, Schema, pipe } from "effect"',
  `import type { PathFromString } from "${source}effect/index.ts"`,
  `import { Paths, native } from "${source}effect/index.ts"`,
];

await test("native schemas have exact types and only paths need Paths", () => {
  const code = [
    ...imports,
    ...nativeSchemaImports,
    'const schema = native.PathFromString("abs", "file")',
    check("typeof schema", 'PathFromString<"native", "abs", "file">'),
    check("typeof schema.Type", 'Main.Path<"native", "abs", "file">'),
    check("typeof schema.Encoded", "string"),
    check("typeof schema.DecodingServices", "Paths"),
    check("typeof schema.EncodingServices", "Paths"),
    "const name = native.SegmentFromString",
    check("typeof name.Type", 'Main.Segment<"native">'),
    check("typeof name.Encoded", "string"),
    check("typeof name.DecodingServices", "never"),
    check("typeof name.EncodingServices", "never"),
  ].join("\n");
  assert.deepEqual(compileText(code, path), []);
});

for (const annotation of ["", ': PathFromString<"native", "abs", "dir">']) {
  const title = annotation === "" ? "an inferred" : "an annotated";
  await test(title + " native schema does not run without Paths", () => {
    const code = [
      ...nativeSchemaImports,
      `const schema${annotation} = native.PathFromString("abs", "dir")`,
      'const decode = Schema.decodeEffect(schema)("/srv/")',
      "const work = pipe(decode, Effect.flatMap(Schema.encodeEffect(schema)))",
      "const encode = (path: typeof schema.Type) =>",
      "  Schema.encodeEffect(schema)(path)",
      "await Effect.runPromise(pipe(work, Effect.provide(Paths.layerPosix)))",
      "await Effect.runPromise(decode)",
      "export const run = (path: typeof schema.Type) =>",
      "  Effect.runPromise(encode(path))",
    ].join("\n");
    const lines = compileText(code, path).map(({ line }) => line);
    assert.deepEqual(lines, [10, 12]);
  });
}

await test("the native namespace declares exactly two schemas", () => {
  const { options } = projectConfig("test/tsconfig.json");
  const file = adapterFile("effect");
  const compiler = ts.createProgram([file], options);
  const parsed = compiler.getSourceFile(file);
  assert.ok(parsed);
  const checker = compiler.getTypeChecker();
  const module = checker.getSymbolAtLocation(parsed);
  assert.ok(module);
  const isNative = (symbol: ts.Symbol) => symbol.getName() === "native";
  const native = checker.getExportsOfModule(module).find(isNative);
  assert.ok(native);
  assert.notEqual(native.flags & ts.SymbolFlags.Alias, 0);
  const namespace = checker.getAliasedSymbol(native);
  const names = checker
    .getExportsOfModule(namespace)
    .map(symbol => symbol.getName());
  assert.equal(names.sort().join(" "), "PathFromString SegmentFromString");
});
