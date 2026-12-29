import assert from "node:assert/strict";
import { test } from "node:test";
import { compileText } from "./compiler-fixture.ts";

const file = "test/domain/virtual.ts";
const prelude = [
  'import type { Segment } from "../../src/domain/segment.ts";',
  'import type { Tree } from "../../src/domain/tree.ts";',
  'type Posix = Segment<"posix">;',
  'type Win32 = Segment<"win32">;',
  "declare const numbers: Tree<Posix, number>;",
];

await test("a tree of numbers is a tree of numbers or texts", () => {
  const line = "const wider: Tree<Posix, number | string> = numbers;";
  assert.deepEqual(compileText([...prelude, line].join("\n"), file), []);
});

for (const type of [
  "Tree<Win32, number>",
  // A type that let the names widen would accept this one.
  "Tree<Posix | Win32, number>",
  "Tree<Posix, string>",
])
  await test("a tree of POSIX names and numbers is no " + type, () => {
    const line = `const other: ${type} = numbers;`;
    const found = compileText([...prelude, line].join("\n"), file);
    assert.deepEqual(found, [{ code: 2322, line: prelude.length + 1 }]);
  });
