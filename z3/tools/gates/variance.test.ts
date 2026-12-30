import assert from "node:assert/strict";
import { test } from "node:test";
import { compileText } from "./compiler-fixture.ts";

await test("path types widen only the parameters intended for widening", () => {
  const prelude = [
    "import type { Anchor, Endpoint, Path, Segment, Target }",
    '  from "../../src/facade/index.ts"',
    'import type { Start } from "../../src/domain/start.ts"',
    'declare const start: Start<"win32", "abs">',
    'declare const path: Path<"posix", "rel", "dir">',
    'declare const windows: Segment<"win32">',
    'declare const url: Segment<"url">',
  ];
  const good = [
    'const targetStart: Start<Target, "abs"> = start',
    'const anchorStart: Start<"win32", Anchor> = start',
    'const sameTargetPath: Path<"posix", "rel", "dir"> = path',
    'const anchorPath: Path<"posix", Anchor, "dir"> = path',
    'const endpointPath: Path<"posix", "rel", Endpoint<"posix">> = path',
    'const names: ReadonlyArray<Segment<"win32">> = [windows]',
  ];
  const bad = [
    'const targetPath: Path<Target, "rel", "dir"> = path',
    "const names: ReadonlyArray<Segment<Target>> = [windows, url]",
  ];
  const filename = "test/facade/virtual.ts";
  assert.deepEqual(compileText([...prelude, ...good].join("\n"), filename), []);
  assert.deepEqual(compileText([...prelude, ...bad].join("\n"), filename), [
    { line: prelude.length + 1, code: 2322 },
    { line: prelude.length + 2, code: 2322 },
    { line: prelude.length + 2, code: 2322 },
  ]);
});
