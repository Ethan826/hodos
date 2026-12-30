import assert from "node:assert/strict";
import { test } from "node:test";
import { compileText } from "./compiler-fixture.ts";

await test("Exact distinguishes modifiers and extra optional fields", () => {
  const lines = [
    'import type { Exact } from "../../tools/gates/exact.ts"',
    "type Plain = { value: string }",
    "type Optional = Plain & { text?: string }",
    "type ReadonlyValue = { readonly value: string }",
    "const same: Exact<Plain, { value: string }> = true",
    "const optional: Exact<Plain, Optional> = false",
    "const optionalReverse: Exact<Optional, Plain> = false",
    "const readonly: Exact<Plain, ReadonlyValue> = false",
    "const readonlyReverse: Exact<ReadonlyValue, Plain> = false",
    "const union: Exact<Plain | { other: number },",
    "  Optional | { other: number }> = false",
    "const nested: Exact<{ reason: Plain }, { reason: Optional }> = false",
    "const anyControl: Exact<any, string> = false",
    'const unionControl: Exact<"a" | "b", "a"> = false',
  ];
  assert.deepEqual(compileText(lines.join("\n"), "test/facade/virtual.ts"), []);
});
