import assert from "node:assert/strict";
import { test } from "node:test";
import { compileText } from "./compiler-fixture.ts";

const source = "test/facade/virtual.ts";
const prelude = 'import * as H from "../../src/facade/index.ts"\n';

await test("the native service preserves exact member and path types", () => {
  const lines = [
    'import type { Exact } from "../../tools/gates/exact.ts"',
    'type Reader = <A extends H.Anchor, E extends "dir" | "file">(',
    '  anchor: A, endpoint: E, text: string) => H.Path<"native", A, E>',
    'type Safe = <A extends H.Anchor, E extends "dir" | "file">(',
    "  anchor: A, endpoint: E, text: string) =>",
    '  H.SafeResult<H.Path<"native", A, E>, H.InvalidPath<"native">>',
    'type Expected = H.Constructors<"native"> & {',
    "  readonly parse: Reader; readonly parseLenient: Reader",
    "  readonly safeParse: Safe; readonly safeParseLenient: Safe",
    '  readonly safeRender: (path: H.AnyPath<"native">) =>',
    "    H.SafeResult<string, H.UnwritablePath>",
    "  readonly rootOf: <A extends H.Anchor>(",
    '    path: H.Path<"native", A, "dir" | "file">) => H.NativeRoot<A>',
    "}",
    "const service: Exact<H.NativePaths, Expected> = true",
    'type Unwritable = { readonly code: "InvalidRoot" } | {',
    '  readonly code: "NotAPath"; readonly expected?: {',
    "    readonly target: H.Target; readonly anchor?: H.Anchor",
    "    readonly endpoint?: H.Endpoint<H.Target> } }",
    "const unwritable: Exact<H.UnwritablePath, Unwritable> = true",
    "const posix: Exact<typeof H.posixPaths, H.NativePaths> = true",
    "const win32: Exact<typeof H.win32Paths, H.NativePaths> = true",
    'const system: Exact<H.NativeTarget, "posix" | "win32"> = true',
    'const rel: Exact<H.NativeRoot<"rel">, H.NoRoot> = true',
    'const abs: Exact<H.NativeRoot<"abs">, H.AbsoluteRoot |',
    '  { readonly kind: "slash" }> = true',
    'const base = H.posixPaths.parse("abs", "dir", "/")',
    "const child = H.win32Paths.file(H.posixPaths.segment('a'))",
    "const direct = H.append(base, H.append(H.win32Paths.empty, child))",
    "const curried = H.append(H.append(H.win32Paths.empty, child))(base)",
    "const equal = H.equals(H.append(base, child), direct)",
    'type File = H.Path<"native", "abs", "file">',
    "const first: Exact<typeof direct, File> = true",
    "const second: Exact<typeof curried, File> = true",
    "const third: Exact<typeof equal, boolean> = true",
  ];
  const diagnostics = compileText(prelude + lines.join("\n"), source);
  assert.equal(diagnostics.length, 0, JSON.stringify(diagnostics));
});

await test("a nested native append can supply the base directory", () => {
  const lines = [
    'import type { Exact } from "../../tools/gates/exact.ts"',
    "const paths = H.posixPaths",
    'const directory = paths.parse("rel", "dir", "a/")',
    "const relative = H.append(H.append(directory, directory), directory)",
    'const root = paths.parse("abs", "dir", "/")',
    'const file = paths.file(paths.segment("f"))',
    "const absolute = H.append(H.append(root, relative), file)",
    'const rel: Exact<typeof relative, H.Path<"native", "rel", "dir">> = true',
    'const abs: Exact<typeof absolute, H.Path<"native", "abs", "file">> = true',
  ];
  const diagnostics = compileText(prelude + lines.join("\n"), source);
  assert.equal(diagnostics.length, 0, JSON.stringify(diagnostics));
});

const invalidCalls = [
  ["H.posixPaths.root", 2339],
  ["H.posixPaths.drive", 2339],
  ["H.win32Paths.share", 2339],
  ["H.win32Paths.render", 2339],
  ['H.posixPaths.withExtension("txt")', 2345],
  ['const name = H.win32.segment("a")', 0],
  ['H.posixPaths.withExtension(H.posix.extension("txt"))(name)', 2345],
  ["H.append(H.posixPaths.empty, H.posix.empty)", 2769],
  ["H.append(H.win32Paths.empty, H.win32.empty)", 2769],
  ["H.append(H.posixPaths.empty, H.url.empty)", 2769],
  ["H.append(H.posixPaths.empty)(H.posix.empty)", 2345],
  ["H.append(H.win32Paths.empty)(H.win32.empty)", 2345],
  ["H.append(H.posixPaths.empty)(H.url.empty)", 2345],
  ["H.equals(H.posixPaths.empty, H.posix.empty)", 2769],
  ["H.equals(H.win32Paths.empty, H.win32.empty)", 2769],
  ["H.equals(H.posixPaths.empty, H.url.empty)", 2769],
] as const;

await test("the compiler refuses mixed targets and raw extensions", () => {
  const code = ([line]: (typeof invalidCalls)[number]) => line;
  const diagnostics = compileText(
    prelude + invalidCalls.map(code).join("\n"),
    source,
  );
  const actual = diagnostics.map(({ code, line }) => [line, code].join(":"));
  const expected = invalidCalls.flatMap(([, code], index) =>
    code === 0 ? [] : [[index + 2, code].join(":")],
  );
  const matches = (entry: string, index: number) => entry === expected[index];
  assert.ok(
    actual.length === expected.length && actual.every(matches),
    "Got " + actual.join(", ") + ". Expected " + expected.join(", "),
  );
});
