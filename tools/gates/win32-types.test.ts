import assert from "node:assert/strict";
import { test } from "node:test";
import { compileText } from "./compiler-fixture.ts";

const types = [
  'import * as H from "../../src/facade/index.ts"',
  'import type { Result } from "../../src/domain/result.ts"',
  'import { filterOrFail } from "../../src/domain/result.ts"',
  'import type { Exact } from "../../tools/gates/exact.ts"',
  'type Common = "NotText" | "EmptySegment" | "DotSegment"',
  '  | "UnpairedSurrogate" | "ForbiddenCharacter"',
  'type Windows = Common | "TrailingDotOrSpace" | "ReservedName"',
  'const posix: Exact<H.InvalidSegment<"posix">["code"], Common> = true',
  'const url: Exact<H.InvalidSegment<"url">["code"], Common> = true',
  'const windows: Exact<H.InvalidSegment<"win32">["code"], Windows> = true',
  'type Share = { readonly code: "InvalidServer" } | {',
  '  readonly code: "InvalidShareName"',
  "  readonly reason: WindowsName }",
  "const share: Exact<H.InvalidShare, Share> = true",
  'type Trailing = { readonly code: "TrailingDotOrSpace";'
    + " readonly index: number }",
  'const trailing: Exact<Extract<H.InvalidSegment<"win32">,',
  '  { code: "TrailingDotOrSpace" }>, Trailing> = true',
  "type Name<T extends H.Target> = Extract<H.InvalidPath<T>,",
  '  { code: "InvalidName" }>["reason"]',
  'const native: Exact<H.NativeTarget, "posix" | "win32"> = true',
  'type Letters = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I"',
  '  | "J" | "K" | "L" | "M" | "N" | "O" | "P" | "Q" | "R" | "S"',
  '  | "T" | "U" | "V" | "W" | "X" | "Y" | "Z"',
  "const letters: Exact<H.DriveLetter, Letters> = true",
  'const posixError: Exact<Name<"posix">, H.InvalidSegment<"posix">> = true',
  'const windowsError: Exact<Name<"win32">, H.InvalidSegment<"win32">> = true',
  'type CommonName = { readonly code: "NotText" }',
  '  | { readonly code: "EmptySegment" }',
  '  | { readonly code: "DotSegment"; readonly text: "." | ".." }',
  '  | { readonly code: "UnpairedSurrogate"; readonly index: number }',
  '  | { readonly code: "ForbiddenCharacter"; readonly index: number }',
  "type WindowsName = CommonName | Trailing",
  '  | { readonly code: "ReservedName" }',
  'const commonName: Exact<H.InvalidSegment<"posix">, CommonName> = true',
  'const urlName: Exact<H.InvalidSegment<"url">, CommonName> = true',
  'const windowsName: Exact<H.InvalidSegment<"win32">, WindowsName> = true',
  'type TextFault<N> = { readonly code: "NotAList" }',
  '  | { readonly code: "InvalidName";',
  "  readonly position: number; readonly reason: N }",
  'const posixText: Exact<H.InvalidText<"posix">, TextFault<CommonName>>',
  "  = true",
  'const urlText: Exact<H.InvalidText<"url">, TextFault<CommonName>> = true',
  'const windowsText: Exact<H.InvalidText<"win32">, TextFault<WindowsName>>',
  "  = true",
  'type Fault<E, N> = { readonly code: "NotText" }',
  '  | { readonly code: "InvalidRoot" }',
  '  | { readonly code: "WrongAnchor"; readonly expected: "abs" | "rel" }',
  '  | { readonly code: "WrongEndpoint"; readonly expected: E }',
  '  | { readonly code: "InvalidName"; readonly position: number;',
  "      readonly reason: N }",
  'type UrlFault = Fault<"trailingSlash" | "noTrailingSlash", CommonName>',
  '  | { readonly code: "InvalidEncoding"; readonly position: number }',
  'const urlFault: Exact<H.InvalidPath<"url">, UrlFault> = true',
  'const posixFault: Exact<H.InvalidPath<"posix">,',
  '  Fault<"dir" | "file", CommonName>> = true',
  'const winFault: Exact<H.InvalidPath<"win32">,',
  '  Fault<"dir" | "file", WindowsName>> = true',
  "const convertedDir = H.posix.fromWin32(H.win32.empty)",
  'declare const name: H.Segment<"win32">',
  "const convertedFile = H.posix.fromWin32(H.win32.file(name))",
  'const directory: Exact<typeof convertedDir, H.Path<"posix", "rel", "dir">>',
  "  = true",
  'const file: Exact<typeof convertedFile, H.Path<"posix", "rel", "file">>',
  "  = true",
  "declare const input: Result<number, number>",
  "const filtered = filterOrFail((n: number) => n > 0,",
  "  (n: number) => String(n))(input)",
  "const errors: Exact<typeof filtered, Result<number, string | number>>",
  "  = true",
];

await test("Windows and POSIX errors and conversion types are exact", () => {
  assert.deepEqual(compileText(types.join("\n"), "test/facade/virtual.ts"), []);
});

await test("internal root types retain the target and anchor", () => {
  const lines = [
    'import { startRoot } from "../../src/domain/start.ts"',
    'import type { Start } from "../../src/domain/start.ts"',
    'import type { Exact } from "../../tools/gates/exact.ts"',
    'declare const posix: Start<"posix", "abs">',
    'declare const url: Start<"url", "abs">',
    'declare const relativePosix: Start<"posix", "rel">',
    'declare const relativeUrl: Start<"url", "rel">',
    'declare const relativeWindows: Start<"win32", "rel">',
    "const posixRoot = startRoot(posix)",
    "const urlRoot = startRoot(url)",
    "const posixRelative = startRoot(relativePosix)",
    "const urlRelative = startRoot(relativeUrl)",
    "const windowsRelative = startRoot(relativeWindows)",
    "const checkPosix: Exact<typeof posixRoot,",
    '  { readonly kind: "slash" }> = true',
    "const checkUrl: Exact<typeof urlRoot,",
    '  { readonly kind: "slash" }> = true',
    "const checkPosixRelative: Exact<typeof posixRelative,",
    '  { readonly kind: "relative" }> = true',
    "const checkUrlRelative: Exact<typeof urlRelative,",
    '  { readonly kind: "relative" }> = true',
    "const checkWindowsRelative: Exact<typeof windowsRelative,",
    '  { readonly kind: "relative" }> = true',
  ];
  assert.deepEqual(compileText(lines.join("\n"), "test/facade/virtual.ts"), []);
});

const prelude = [
  'import { makePath } from "../../src/domain/path.ts"',
  "import { driveStart, relativeStart, singleRoot }"
    + ' from "../../src/domain/start.ts"',
  'import type { Path, Segment } from "../../src/facade/index.ts"',
  'declare const name: Segment<"posix">',
];

await test("internal roots cannot mismatch the anchor or target", () => {
  const bad = [
    'singleRoot("win32")',
    'const path: Path<"win32", "abs", "dir"> = makePath({',
    '  start: relativeStart("win32"), endpoint: "dir", segments: [] })',
    'makePath({ start: driveStart("C"), endpoint: "dir", segments: [name] })',
  ];
  const good = [
    'singleRoot("posix")',
    'const path: Path<"win32", "abs", "dir"> = makePath({',
    '  start: driveStart("C"), endpoint: "dir", segments: [] })',
    'makePath({ start: singleRoot("posix"), endpoint: "dir",'
      + " segments: [name] })",
  ];
  assert.deepEqual(
    compileText([...prelude, ...bad].join("\n"), "test/facade/virtual.ts"),
    [
      { code: 2345, line: 5 },
      { code: 2322, line: 6 },
      { code: 2322, line: 8 },
    ],
  );
  assert.deepEqual(
    compileText([...prelude, ...good].join("\n"), "test/facade/virtual.ts"),
    [],
  );
});
