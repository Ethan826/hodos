import assert from "node:assert/strict";
import { statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import {
  expectedFiles,
  install,
  pack,
  packedFiles,
  packedManifest,
  run,
  stagePackage,
} from "./package.fixtures.ts";
import { slashPath } from "./system-path.ts";

const packageName = "hodos-path";
const deepFile = "dist/domain/path.js";
const entryExports = {
  ".": { types: "./dist/facade/index.d.ts", default: "./dist/facade/index.js" },
};
const dependencyFields = [
  "dependencies",
  "peerDependencies",
  "optionalDependencies",
  "bundledDependencies",
  "bundleDependencies",
];
const programLines = [
  'import { append, posix, win32 } from "hodos-path"',
  'const base = posix.parse("abs", "dir", "/srv/uploads/")',
  'const file = posix.parse("rel", "file", "report.txt")',
  "console.log(posix.render(append(base, file)))",
];
const badAppend = 'append(base, win32.parse("rel", "file", "report.txt"))';
const resolutions = [
  {
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
  },
  {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  },
];

/** Reports diagnostics in the consumer and fails on declaration errors. */
const diagnostics = (file: string, options: ts.CompilerOptions) => {
  const locate = (diagnostic: ts.Diagnostic) => {
    assert.equal(
      diagnostic.file?.fileName,
      file,
      ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"),
    );
    assert.ok(diagnostic.start !== undefined);
    const position = diagnostic.file.getLineAndCharacterOfPosition(
      diagnostic.start,
    );
    return { code: diagnostic.code, line: position.line + 1 };
  };
  return ts
    .getPreEmitDiagnostics(ts.createProgram([file], options))
    .map(locate);
};

await test("packed npm package", async context => {
  const archive = pack(stagePackage(context));

  await context.test("archive contains only the entry's files", () => {
    assert.deepEqual(packedFiles(archive), expectedFiles());
  });

  await context.test("manifest has one typed entry and no dependencies", () => {
    const manifest = packedManifest(archive);
    assert.ok(typeof manifest === "object" && manifest !== null);
    assert.ok("exports" in manifest, "missing exports");
    assert.equal(
      JSON.stringify(manifest.exports),
      JSON.stringify(entryExports),
    );
    for (const field of dependencyFields) {
      assert.ok(!Object.hasOwn(manifest, field), "unexpected " + field);
    }
  });

  const consumer = install(context, archive);
  const source = programLines.join("\n") + "\n";
  writeFileSync(join(consumer, "example.mjs"), source);

  await context.test("Node refuses a packed file outside exports", () => {
    const file = join(consumer, "node_modules", packageName, deepFile);
    assert.ok(statSync(file).isFile());
    const specifier = JSON.stringify(packageName + "/" + deepFile);
    const probe = [
      'import assert from "node:assert/strict"',
      "await assert.rejects(import(" + specifier + "), {",
      '  code: "ERR_PACKAGE_PATH_NOT_EXPORTED",',
      "})",
    ].join("\n");
    run(process.execPath, ["--input-type=module", "--eval", probe], consumer);
  });

  await context.test("Node runs the installed entry", () => {
    assert.equal(
      run(process.execPath, ["example.mjs"], consumer),
      "/srv/uploads/report.txt\n",
    );
  });

  await context.test("Bun runs the installed entry", () => {
    assert.equal(
      run("bun", ["example.mjs"], consumer),
      "/srv/uploads/report.txt\n",
    );
  });

  for (const resolution of resolutions) {
    const name = ts.ModuleResolutionKind[resolution.moduleResolution];
    await context.test(name + " checks the installed declarations", () => {
      const file = slashPath(join(consumer, "example.mts"));
      const options = {
        ...resolution,
        target: ts.ScriptTarget.ES2022,
        types: [],
        strict: true,
        noEmit: true,
      };
      writeFileSync(file, source);
      assert.deepEqual(diagnostics(file, options), []);
      writeFileSync(file, source + badAppend + "\n");
      assert.deepEqual(diagnostics(file, options), [
        { code: 2769, line: programLines.length + 1 },
      ]);
    });
  }
});
