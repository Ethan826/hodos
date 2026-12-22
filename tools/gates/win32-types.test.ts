import assert from "node:assert/strict"
import { test } from "node:test"
import { compileText } from "./compiler-fixture.ts"

const types = [
  'import * as H from "../../src/facade/index.ts"',
  'import { filterOrFail } from "../../src/domain/result.ts"',
  'type Exact<A, B> = 0 extends (1 & A) ? false :',
  '  [A] extends [B] ? [B] extends [A] ? true : false : false',
  'type Common = "EmptySegment" | "DotSegment" | "UnpairedSurrogate"',
  '  | "ForbiddenCharacter"',
  'type Windows = Common | "TrailingDotOrSpace" | "ReservedName"',
  'const posix: Exact<H.InvalidSegment<"posix">["_tag"], Common> = true',
  'const url: Exact<H.InvalidSegment<"url">["_tag"], Common> = true',
  'const windows: Exact<H.InvalidSegment<"win32">["_tag"], Windows> = true',
  'type Share = { readonly _tag: "InvalidServer" } | {',
  '  readonly _tag: "InvalidShareName"',
  '  readonly reason: H.InvalidSegment<"win32"> }',
  'const share: Exact<H.InvalidShare, Share> = true',
  'type Trailing = { readonly _tag: "TrailingDotOrSpace";'
    + ' readonly index: number }',
  'const trailing: Exact<Extract<H.InvalidSegment<"win32">,',
  '  { _tag: "TrailingDotOrSpace" }>, Trailing> = true',
  'type Name<T extends H.Target> = Extract<H.InvalidPath<T>,',
  '  { _tag: "InvalidName" }>["reason"]',
  'const native: Exact<H.NativeTarget, "posix" | "win32"> = true',
  'type Letters = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I"',
  '  | "J" | "K" | "L" | "M" | "N" | "O" | "P" | "Q" | "R" | "S"',
  '  | "T" | "U" | "V" | "W" | "X" | "Y" | "Z"',
  'const letters: Exact<H.DriveLetter, Letters> = true',
  'const posixError: Exact<Name<"posix">, H.InvalidSegment<"posix">> = true',
  'const windowsError: Exact<Name<"win32">, H.InvalidSegment<"win32">> = true',
  'const convertedDir = H.posix.fromWin32(H.win32.empty)',
  'declare const name: H.Segment<"win32">',
  'const convertedFile = H.posix.fromWin32(H.win32.file(name))',
  'const directory: Exact<typeof convertedDir, H.Path<"posix", "rel", "dir">>',
  '  = true',
  'const file: Exact<typeof convertedFile, H.Path<"posix", "rel", "file">>',
  '  = true',
  'declare const input: H.Result<number, number>',
  'const filtered = filterOrFail((n: number) => n > 0,',
  '  (n: number) => String(n))(input)',
  'const errors: Exact<typeof filtered, H.Result<number, string | number>>',
  '  = true',
]

await test("Windows and POSIX errors and conversion types are exact", () => {
  assert.deepEqual(compileText(types.join("\n"), "test/facade/virtual.ts"), [])
})

const prelude = [
  'import { makePath } from "../../src/domain/path.ts"',
  'import { driveStart, relativeStart, singleRoot }'
    + ' from "../../src/domain/start.ts"',
  'import type { Path, Segment } from "../../src/facade/index.ts"',
  'declare const name: Segment<"posix">',
]

await test("internal roots cannot mismatch the anchor or target", () => {
  const bad = [
    'singleRoot("win32")',
    'const path: Path<"win32", "abs", "dir"> = makePath({',
    '  start: relativeStart("win32"), endpoint: "dir", segments: [] })',
    'makePath({ start: driveStart("C"), endpoint: "dir", segments: [name] })',
  ]
  const good = [
    'singleRoot("posix")',
    'const path: Path<"win32", "abs", "dir"> = makePath({',
    '  start: driveStart("C"), endpoint: "dir", segments: [] })',
    'makePath({ start: singleRoot("posix"), endpoint: "dir",'
      + ' segments: [name] })',
  ]
  assert.deepEqual(compileText([...prelude, ...bad].join("\n"),
    "test/facade/virtual.ts"), [
    { code: 2345, line: 5 }, { code: 2322, line: 6 }, { code: 2322, line: 8 },
  ])
  assert.deepEqual(compileText([...prelude, ...good].join("\n"),
    "test/facade/virtual.ts"), [])
})
