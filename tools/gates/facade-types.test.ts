import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import { compileText, projectConfig } from "./compiler-fixture.ts";
import { facade, repository } from "./lint-fixtures.ts";

await test("the facade exports exactly the approved values and types", () => {
  const filename = join(repository, facade);
  const { options } = projectConfig("tsconfig.json");
  const program = ts.createProgram([filename], options);
  const source = program.getSourceFile(filename);
  assert.ok(source !== undefined);
  const checker = program.getTypeChecker();
  const module = checker.getSymbolAtLocation(source);
  assert.ok(module !== undefined);
  const exported = checker.getExportsOfModule(module);
  const name = (symbol: ts.Symbol) => symbol.getName();
  const expected = [
    "AbsoluteRoot",
    "Anchor",
    "AnyPath",
    "CommonPathFault",
    "Constructors",
    "DirectoryEndpoint",
    "DotName",
    "DriveLetter",
    "Endpoint",
    "Extension",
    "FileEndpoint",
    "InvalidExtension",
    "InvalidPath",
    "InvalidSegment",
    "InvalidShare",
    "InvalidText",
    "InvalidUploadSegment",
    "NativePaths",
    "NativeRoot",
    "NativeTarget",
    "NoRoot",
    "Path",
    "RefusedText",
    "RootedConstructors",
    "SafeReader",
    "SafeResult",
    "Segment",
    "Target",
    "ThrowingReader",
    "UnwritablePath",
    "WindowsRoot",
    "anchorOf",
    "append",
    "endpointOf",
    "equals",
    "posix",
    "posixPaths",
    "segmentsOf",
    "targetOf",
    "textOf",
    "url",
    "win32",
    "win32Paths",
  ];
  assert.equal(exported.map(name).sort().join(", "), expected.join(", "));
});

await test("constructors and inspectors have exact public signatures", () => {
  const lines = [
    'import * as H from "../../src/facade/index.ts"',
    'import type { Exact } from "../../tools/gates/exact.ts"',
    "type C<T extends H.Target> = {",
    '  readonly empty: H.Path<T, "rel", H.DirectoryEndpoint<T>>',
    "  readonly directory: (segments: ReadonlyArray<H.Segment<T>>) =>",
    '    H.Path<T, "rel", H.DirectoryEndpoint<T>>',
    "  readonly file: (name: H.Segment<T>) =>",
    '    H.Path<T, "rel", H.FileEndpoint<T>>',
    "  readonly segment: (text: string) =>",
    "    H.Segment<T>",
    "  readonly safeSegment: (text: string) =>",
    "    H.SafeResult<H.Segment<T>, H.InvalidSegment<T>>",
    "  readonly extension: (text: string) => H.Extension",
    "  readonly safeExtension: (text: string) =>",
    "    H.SafeResult<H.Extension, H.InvalidExtension>",
    "  readonly withExtension: (extension: H.Extension) =>",
    "    (name: H.Segment<T>) => H.Segment<T>",
    "  readonly uploadSegment: (text: string) => H.Segment<T>",
    "  readonly safeUploadSegment: (text: string) =>",
    "    H.SafeResult<H.Segment<T>, H.InvalidUploadSegment>",
    "  readonly directoryFrom: (texts: ReadonlyArray<string>) =>",
    '    H.Path<T, "rel", H.DirectoryEndpoint<T>>',
    "  readonly safeDirectoryFrom: (texts: ReadonlyArray<string>) =>",
    '    H.SafeResult<H.Path<T, "rel", H.DirectoryEndpoint<T>>,'
      + " H.InvalidText<T>>",
    "}",
    "type Rooted<T extends H.Target> = C<T> & {",
    '  readonly root: H.Path<T, "abs", H.DirectoryEndpoint<T>>',
    "}",
    "type PlainReader<T extends H.Target> =",
    "  <A extends H.Anchor, E extends H.Endpoint<T>>(",
    "  anchor: A, endpoint: E, text: string) => H.Path<T, A, E>",
    'type Reader = <A extends H.Anchor, E extends H.Endpoint<"posix">>(',
    "  anchor: A, endpoint: E, text: string) =>",
    '  H.SafeResult<H.Path<"posix", A, E>, H.InvalidPath<"posix">>',
    'type UrlReader = <A extends H.Anchor, E extends H.Endpoint<"url">>(',
    "  anchor: A, endpoint: E, text: string) =>",
    '  H.SafeResult<H.Path<"url", A, E>, H.InvalidPath<"url">>',
    'type UrlNamespace = Rooted<"url"> & {',
    '  readonly render: (path: H.AnyPath<"url">) => string',
    '  readonly parse: PlainReader<"url">',
    '  readonly parseLenient: PlainReader<"url">',
    "  readonly safeParse: UrlReader; readonly safeParseLenient: UrlReader",
    "}",
    // TypeScript's typeof module namespace has ordinary property types.
    "type Namespace<T> = { -readonly [K in keyof T]: T[K] }",
    "const url: Exact<Namespace<typeof H.url>, Namespace<UrlNamespace>>",
    "  = true",
    "const urlParse: Exact<typeof H.url.safeParse, UrlReader> = true",
    "const urlLenient: Exact<typeof H.url.safeParseLenient, UrlReader>",
    "  = true",
    "const urlRender: Exact<typeof H.url.render,",
    '  (path: H.AnyPath<"url">) => string> = true',
    "const posix: Exact<Namespace<Pick<typeof H.posix,",
    '  keyof Rooted<"posix">>>,',
    '  Namespace<Rooted<"posix">>> = true',
    'const windows: Exact<Namespace<Pick<typeof H.win32, keyof C<"win32">>>,',
    '  Namespace<C<"win32">>> = true',
    'const windowsRoot: Exact<"root" extends keyof typeof H.win32',
    "  ? true : false, false> = true",
    'const constructors: Exact<H.Constructors<"win32">, C<"win32">> = true',
    'const rooted: Exact<H.RootedConstructors<"url">, Rooted<"url">> = true',
    'const plainPosix: Exact<typeof H.posix.parse, PlainReader<"posix">>',
    "  = true",
    "const plainPosixLenient: Exact<typeof H.posix.parseLenient,",
    '  PlainReader<"posix">> = true',
    'const plainWindows: Exact<typeof H.win32.parse, PlainReader<"win32">>',
    "  = true",
    "const plainWindowsLenient: Exact<typeof H.win32.parseLenient,",
    '  PlainReader<"win32">> = true',
    "const render: Exact<typeof H.posix.render,",
    '  (path: H.AnyPath<"posix">) => string> = true',
    "const parse: Exact<typeof H.posix.safeParse, Reader> = true",
    "const lenient: Exact<typeof H.posix.safeParseLenient, Reader> = true",
    "type WindowsReader = <A extends H.Anchor,"
      + ' E extends H.Endpoint<"win32">>(',
    "  anchor: A, endpoint: E, text: string) =>",
    '  H.SafeResult<H.Path<"win32", A, E>, H.InvalidPath<"win32">>',
    "const windowsParse: Exact<typeof H.win32.safeParse, WindowsReader>",
    "  = true",
    "const windowsLenient: Exact<typeof H.win32.safeParseLenient,",
    "  WindowsReader> = true",
    "const windowsRender: Exact<typeof H.win32.render,",
    '  (path: H.AnyPath<"win32">) => string> = true',
    "const drive: Exact<typeof H.win32.drive, (letter: H.DriveLetter) =>",
    '  H.Path<"win32", "abs", "dir">> = true',
    "const share: Exact<typeof H.win32.share, (server: string, name: string)",
    '  => H.Path<"win32", "abs", "dir">> = true',
    "const safeShare: Exact<typeof H.win32.safeShare,",
    "  (server: string, name: string) =>",
    '  H.SafeResult<H.Path<"win32", "abs", "dir">, H.InvalidShare>> = true',
    "type ExpectedResult = { readonly success: true; readonly data: number }",
    "  | { readonly success: false; readonly error: string }",
    "const result: Exact<H.SafeResult<number, string>, ExpectedResult>",
    "  = true",
    "type RootOf = <A extends H.Anchor>(",
    '  path: H.Path<"win32", A, H.Endpoint<"win32">>) => H.WindowsRoot<A>',
    "const rootOf: Exact<typeof H.win32.rootOf, RootOf> = true",
    'type Convert = <E extends H.Endpoint<"win32">>(',
    '  path: H.Path<"win32", "rel", E>) => H.Path<"posix", "rel", E>',
    "const conversion: Exact<typeof H.posix.fromWin32, Convert> = true",
    'declare const name: H.Segment<"url">',
    'declare const path: H.Path<"posix", "abs", "file">',
    "const text = H.textOf(name)",
    "const target = H.targetOf(path)",
    "const anchor = H.anchorOf(path)",
    "const endpoint = H.endpointOf(path)",
    "const segments = H.segmentsOf(path)",
    "const equal = H.equals(path, H.posix.root)",
    "const first: Exact<typeof text, string> = true",
    'const second: Exact<typeof target, "posix"> = true',
    'const third: Exact<typeof anchor, "abs"> = true',
    'const fourth: Exact<typeof endpoint, "file"> = true',
    'const fifth: Exact<typeof segments, ReadonlyArray<H.Segment<"posix">>>',
    "  = true",
    "const sixth: Exact<typeof equal, boolean> = true",
  ];
  const diagnostics = compileText(lines.join("\n"), "test/facade/virtual.ts");
  assert.deepEqual(diagnostics, []);
});

await test("data is unavailable before narrowing a safe result", () => {
  const prelude =
    'import { posix } from "../../src/facade/index.ts"\n'
    + 'const result = posix.safeParse("abs", "file", "/a")\n';
  const path = "test/facade/virtual.ts";
  assert.deepEqual(compileText(prelude + "result.data", path), [
    { code: 2339, line: 3 },
  ]);
  assert.deepEqual(
    compileText(prelude + "if (result.success) result.data", path),
    [],
  );
});
