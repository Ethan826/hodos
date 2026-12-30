import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";

const runCommand = (gate: string) => {
  const command = new URL("./gate-command.ts", import.meta.url).href;
  const script = `import { runGateCommand } from ${JSON.stringify(command)}
await runGateCommand(${gate})`;
  const result = spawnSync(
    process.execPath,
    ["--input-type=module", "--eval", script],
    { encoding: "utf8" },
  );
  assert.equal(result.error, undefined);
  assert.equal(result.signal, null, result.stderr);
  return result;
};

await test("a throwing gate reports its error and exits with 1", () => {
  const result = runCommand(`async () => {
    await Promise.resolve()
    throw new Error("gate command refused")
  }`);
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /^Error: gate command refused$/mu);
  assert.doesNotMatch(result.stderr, /^Node\.js v/mu);
});

await test("a successful gate exits with 0", () => {
  const result = runCommand('() => console.log("gate command ran")');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "gate command ran\n");
});

/** Checks the only top-level statement permitted after the imports. */
const assertGateCommand = (statement: ts.Statement, file: string) => {
  assert.ok(ts.isExpressionStatement(statement), file);
  const awaited = statement.expression;
  assert.ok(ts.isAwaitExpression(awaited), file);
  const call = awaited.expression;
  assert.ok(ts.isCallExpression(call), file);
  assert.ok(ts.isIdentifier(call.expression), file);
  assert.equal(call.expression.text, "runGateCommand", file);
  assert.equal(call.arguments.length, 1, file);
};

/** Recognizes the direct value import of the wrapper under its own name. */
const isGateCommandImport = (statement: ts.Statement) => {
  if (!ts.isImportDeclaration(statement)) return false;
  const { moduleSpecifier, importClause, attributes } = statement;
  if (!ts.isStringLiteral(moduleSpecifier)) return false;
  if (moduleSpecifier.text !== "./gate-command.ts") return false;
  if (importClause === undefined || importClause.phaseModifier !== undefined) {
    return false;
  }
  if (importClause.name !== undefined || attributes !== undefined) return false;
  const bindings = importClause.namedBindings;
  if (bindings === undefined || !ts.isNamedImports(bindings)) return false;
  const [binding] = bindings.elements;
  return (
    bindings.elements.length === 1
    && binding !== undefined
    && !binding.isTypeOnly
    && binding.propertyName === undefined
    && binding.name.text === "runGateCommand"
  );
};

await test("each gate script runs inside one awaited gate command", () => {
  const directory = import.meta.dirname;
  const isGate = (file: string) => /^check-.*\.ts$/u.test(file);
  const files = readdirSync(directory).filter(isGate);
  assert.ok(files.length >= 5, files.join(", "));
  for (const file of files) {
    const text = readFileSync(join(directory, file), "utf8");
    const source = ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
    );
    const imports = source.statements.slice(0, -1);
    const command = source.statements.at(-1);
    const expectedImport = 'import { runGateCommand } from "./gate-command.ts"';
    assert.ok(
      imports.some(isGateCommandImport),
      `${file} must use ${expectedImport}`,
    );
    assert.ok(command, file);
    assert.ok(
      !ts.isImportDeclaration(command),
      `${file} has an import after the gate call\n${command.getText()}`,
    );
    assert.ok(
      imports.every(ts.isImportDeclaration),
      `${file} must have only imports before its gate call`,
    );
    assertGateCommand(command, file);
  }
});
