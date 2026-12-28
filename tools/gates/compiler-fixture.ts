import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import ts from "typescript";
import { repository } from "./lint-fixtures.ts";
import { slashPath } from "./system-path.ts";

/** A compiler diagnostic located in a fixture, using one-based lines. */
export interface Diagnostic {
  readonly code: number;
  readonly line: number;
}

/** Reads the actual project options, including its inherited options. */
export const projectConfig = (project: string) => {
  const path = slashPath(join(repository, project));
  const config = ts.readConfigFile(path, ts.sys.readFile);
  assert.equal(config.error, undefined);
  const parsed = ts.parseJsonConfigFileContent(
    config.config,
    ts.sys,
    dirname(path),
    undefined,
    path,
  );
  assert.deepEqual(parsed.errors, []);
  return parsed;
};

/**
 * Compiles an in-memory source using the real project and dependency files.
 * Diagnostics in dependencies are failures, too. A fixture declares names
 * only so that the compiler checks their types, so unused names are allowed.
 * `changes` replaces options of the project, to compile as another program does.
 */
export const compileText = (
  code: string,
  path: string,
  project = "test/tsconfig.json",
  changes: ts.CompilerOptions = {},
): ReadonlyArray<Diagnostic> => {
  const options = {
    ...projectConfig(project).options,
    noUnusedLocals: false,
    noUnusedParameters: false,
    ...changes,
  };
  const filename = slashPath(join(repository, path));
  const host = ts.createCompilerHost(options);
  const original = host.getSourceFile.bind(host);
  host.getSourceFile = (file, language, onError, fresh) =>
    file === filename
      ? ts.createSourceFile(file, code, language, true)
      : original(file, language, onError, fresh);
  const program = ts.createProgram([filename], options, host);
  const diagnostics = ts.getPreEmitDiagnostics(program);
  const locate = (diagnostic: ts.Diagnostic): Diagnostic => {
    assert.equal(
      diagnostic.file?.fileName,
      filename,
      ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"),
    );
    assert.ok(diagnostic.file !== undefined && diagnostic.start !== undefined);
    const position = diagnostic.file.getLineAndCharacterOfPosition(
      diagnostic.start,
    );
    return { code: diagnostic.code, line: position.line + 1 };
  };
  return diagnostics.map(locate);
};
