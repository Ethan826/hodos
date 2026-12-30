import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import { compileText } from "./compiler-fixture.ts";
import { repository } from "./lint-fixtures.ts";

await test("type classes infer their lambda and Kind keeps both slots", () => {
  const lines = [
    "import type { Kind, TypeClass, TypeLambda }",
    '  from "../../src/domain/type-lambda.ts"',
    'import type { OptionLambda } from "../../src/domain/option-instances.ts"',
    'import type { ResultLambda } from "../../src/domain/result-instances.ts"',
    'import type { Option } from "../../src/domain/option.ts"',
    'import type { Result } from "../../src/domain/result.ts"',
    'import { optionMonad } from "../../src/domain/option-instances.ts"',
    'import { resultMonad } from "../../src/domain/result-instances.ts"',
    "declare function infer<F extends TypeLambda>(value: TypeClass<F>): F",
    'import type { Exact } from "../../tools/gates/exact.ts"',
    "const option = infer(optionMonad)",
    "const result = infer(resultMonad)",
    "const first: Exact<typeof option, OptionLambda> = true",
    "const second: Exact<typeof result, ResultLambda> = true",
    "const third: Exact<Kind<typeof option, never, number>,",
    "  Option<number>> = true",
    "const fourth: Exact<Kind<typeof result, string, number>,",
    "  Result<number, string>> = true",
    'const blank: Exact<OptionLambda["type"], Option<unknown>> = true',
    'type Filled = (OptionLambda & { readonly Value: number })["type"]',
    "const filled: Exact<Filled, Option<number>> = true",
    "const stringKind: Exact<Kind<OptionLambda, never, string>,",
    "  Option<string>> = true",
    "const mapped = resultMonad.map((value: number) => String(value))",
    'declare const input: Result<number, "reason">',
    "const output = mapped(input)",
    'const fifth: Exact<typeof output, Result<string, "reason">> = true',
  ];
  assert.deepEqual(compileText(lines.join("\n"), "test/facade/virtual.ts"), []);
});

await test("the lambda and instances use no module augmentation", () => {
  const files = [
    "type-lambda",
    "type-classes",
    "option-instances",
    "result-instances",
    "path-instances",
  ];
  for (const file of files) {
    const filename = join(repository, "src/domain", file + ".ts");
    const source = ts.createSourceFile(
      filename,
      readFileSync(filename, "utf8"),
      ts.ScriptTarget.ESNext,
      true,
    );
    assert.equal(source.statements.some(ts.isModuleDeclaration), false, file);
  }
});

await test("Result.flatMap preserves both possible failure types", () => {
  const lines = [
    'import type { Result } from "../../src/domain/result.ts"',
    'import { flatMap } from "../../src/domain/result.ts"',
    'declare const read: Result<number, "read">',
    'declare const next: (value: number) => Result<string, "next">',
    "const output = flatMap(next)(read)",
    'import type { Exact } from "../../tools/gates/exact.ts"',
    'const checked: Exact<typeof output, Result<string, "read" | "next">>',
    "  = true",
  ];
  assert.deepEqual(compileText(lines.join("\n"), "test/facade/virtual.ts"), []);
});

await test("a type parameter cannot receive a type argument", () => {
  const lines = [
    'import type { Option } from "../../src/domain/option.ts"',
    "type Fill<ThingHoldingA, A> = ThingHoldingA<A>",
    "type Bare = Option",
  ];
  assert.deepEqual(compileText(lines.join("\n"), "test/facade/virtual.ts"), [
    { line: 2, code: 2315 },
    { line: 3, code: 2314 },
  ]);
});

await test("Result liftPredicate preserves the predicate input type", () => {
  const lines = [
    'import type { Exact } from "../../tools/gates/exact.ts"',
    'import { liftPredicate } from "../../src/domain/result.ts"',
    'import type { Result } from "../../src/domain/result.ts"',
    "const isZero = (n: number): boolean => n === 0",
    "const check = liftPredicate(isZero, String)",
    "const value = check(0)",
    "const exact: Exact<typeof value, Result<number, string>> = true",
  ];
  assert.deepEqual(compileText(lines.join("\n"), "test/facade/virtual.ts"), []);
});
