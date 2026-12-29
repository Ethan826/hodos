import assert from "node:assert/strict";
import { test } from "node:test";
import { compileText } from "./compiler-fixture.ts";

const filename = "test/facade/virtual.ts";
const prelude = [
  'import * as H from "../../src/facade/index.ts"',
  'import type { Exact } from "../../tools/gates/exact.ts"',
];

await test("Windows roots have exact readonly data for every anchor", () => {
  const lines = [
    ...prelude,
    'type Drive = { readonly kind: "drive"; readonly letter: H.DriveLetter }',
    'type Share = { readonly kind: "share"; readonly server: string;',
    "  readonly share: string }",
    'type Relative = { readonly kind: "relative" }',
    "type Absolute = Drive | Share",
    "const absolute: Exact<H.AbsoluteRoot, Absolute> = true",
    "const relative: Exact<H.NoRoot, Relative> = true",
    'const abs: Exact<H.WindowsRoot<"abs">, Absolute> = true',
    'const rel: Exact<H.WindowsRoot<"rel">, Relative> = true',
    "const either: Exact<H.WindowsRoot<H.Anchor>, Absolute | Relative> = true",
    'declare const path: H.Path<"win32", H.Anchor, H.Endpoint<"win32">>',
    'const drive = H.win32.rootOf(H.win32.drive("C"))',
    "const empty = H.win32.rootOf(H.win32.empty)",
    "const unknown = H.win32.rootOf(path)",
    "const checkDrive: Exact<typeof drive, Absolute> = true",
    "const checkEmpty: Exact<typeof empty, Relative> = true",
    "const checkUnknown: Exact<typeof unknown, Absolute | Relative> = true",
  ];
  assert.deepEqual(compileText(lines.join("\n"), filename), []);
});

await test("Windows root inspection refuses POSIX and URL paths", () => {
  const bad = ["H.win32.rootOf(H.posix.root)", "H.win32.rootOf(H.url.root)"];
  const good = [
    'H.win32.rootOf(H.win32.drive("C"))',
    "H.win32.rootOf(H.win32.empty)",
  ];
  assert.deepEqual(compileText([...prelude, ...bad].join("\n"), filename), [
    { code: 2345, line: 3 },
    { code: 2345, line: 4 },
  ]);
  assert.deepEqual(compileText([...prelude, ...good].join("\n"), filename), []);
});
