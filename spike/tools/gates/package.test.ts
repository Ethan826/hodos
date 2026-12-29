import assert from "node:assert/strict";
import { cpSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import {
  addPeer,
  addPeers,
  expectedFiles,
  folderEntries,
  install,
  pack,
  packedFiles,
  packedManifest,
  peers,
  routeAdapters,
  run,
  stagePackage,
  zipperAdapters,
} from "./package.fixtures.ts";
import { slashPath } from "./system-path.ts";
import { repository } from "./lint-fixtures.ts";
import { consumers } from "./adapter-consumers.fixtures.ts";

const packageName = "hodos-path";
const deepFile = "dist/domain/path.js";
const entryAt = (folder: string) => ({
  types: `./dist/facade/${folder}index.d.ts`,
  default: `./dist/facade/${folder}index.js`,
});
const folderExport = (folder: string) =>
  ["./" + folder, entryAt(folder + "/")] as const;
const entryExports = {
  ".": entryAt(""),
  ...Object.fromEntries(folderEntries.map(folderExport)),
};
const dependencyFields = [
  "dependencies",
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
/** A program that writes, reads and routes a URL, with no other library. */
const routeLines = [
  "import { integer, param, parse, pattern, route, safeRender }",
  '  from "hodos-path/routes"',
  'const user = route(["users", param("id", integer)])',
  "const written = safeRender(user, { path: { id: 7 } })",
  "const id = parse(user, String(written.success && written.data)).path.id",
  "console.log(pattern(user), id + 1)",
];
const badValue = 'safeRender(user, { path: { id: "7" } })';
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

  await context.test(
    "manifest has typed entries and only optional peers",
    () => {
      const manifest = packedManifest(archive);
      assert.ok(typeof manifest === "object" && manifest !== null);
      assert.ok("exports" in manifest, "missing exports");
      assert.equal(
        JSON.stringify(manifest.exports),
        JSON.stringify(entryExports),
      );
      assert.ok("peerDependencies" in manifest);
      assert.ok("peerDependenciesMeta" in manifest);
      assert.ok(
        typeof manifest.peerDependencies === "object"
          && manifest.peerDependencies !== null,
      );
      assert.deepEqual(Object.keys(manifest.peerDependencies), peers);
      const optional = (peer: string) => [peer, { optional: true }];
      assert.deepEqual(
        manifest.peerDependenciesMeta,
        Object.fromEntries(peers.map(optional)),
      );
      for (const field of dependencyFields) {
        assert.ok(!Object.hasOwn(manifest, field), "unexpected " + field);
      }
    },
  );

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

  await context.test("Node and Bun run the routes without a library", () => {
    writeFileSync(join(consumer, "routes.mjs"), routeLines.join("\n") + "\n");
    for (const runtime of [process.execPath, "bun"])
      assert.equal(run(runtime, ["routes.mjs"], consumer), "/users/:id 8\n");
  });

  await context.test("an adapter without its library does not load", () => {
    for (const entry of [...peers, ...routeAdapters, ...zipperAdapters]) {
      const specifier = JSON.stringify(packageName + "/" + entry);
      const probe =
        'import assert from "node:assert/strict"\n'
        + `await assert.rejects(import(${specifier}), `
        + '{ code: "ERR_MODULE_NOT_FOUND" })';
      run(process.execPath, ["--input-type=module", "--eval", probe], consumer);
    }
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
      const program = ts.createProgram([file], options);
      for (const declaration of program.getSourceFiles()) {
        const path = slashPath(declaration.fileName);
        const prefix = "/node_modules/hodos-path/dist/";
        if (!path.includes(prefix)) continue;
        const specifiers = ts.preProcessFile(declaration.text).importedFiles;
        for (const peer of peers) {
          assert.ok(!path.includes(prefix + "facade/" + peer + "/"), path);
          assert.ok(
            !specifiers.some(
              ({ fileName }) =>
                fileName === peer || fileName.startsWith(peer + "/"),
            ),
            path + " imports " + peer,
          );
        }
      }
      writeFileSync(file, source + badAppend + "\n");
      assert.deepEqual(diagnostics(file, options), [
        { code: 2769, line: programLines.length + 1 },
      ]);
    });
  }

  for (const resolution of resolutions) {
    const name = ts.ModuleResolutionKind[resolution.moduleResolution];
    await context.test(name + " checks the declarations of the routes", () => {
      const file = slashPath(join(consumer, "routes.mts"));
      const options = {
        ...resolution,
        target: ts.ScriptTarget.ES2022,
        types: [],
        strict: true,
        noEmit: true,
      };
      writeFileSync(file, routeLines.join("\n") + "\n");
      assert.deepEqual(diagnostics(file, options), []);
      writeFileSync(file, [...routeLines, badValue].join("\n") + "\n");
      assert.deepEqual(diagnostics(file, options), [
        { code: 2322, line: routeLines.length + 1 },
      ]);
    });
  }

  for (const { peer, entry, source, output } of consumers) {
    const isolated = install(context, archive);
    addPeer(isolated, peer);
    const file = slashPath(join(isolated, "adapter.mts"));
    writeFileSync(file, source);
    await context.test(entry + " loads with only its own peer", () => {
      assert.equal(run(process.execPath, [file], isolated), output + "\n");
    });
    for (const resolution of resolutions) {
      const name = ts.ModuleResolutionKind[resolution.moduleResolution];
      await context.test(`${name} checks packed ${entry} declarations`, () => {
        const options = {
          ...resolution,
          target: ts.ScriptTarget.ES2022,
          types: ["node"],
          typeRoots: [join(repository, "node_modules/@types")],
          strict: true,
          noEmit: true,
        };
        assert.deepEqual(diagnostics(file, options), []);
      });
    }
  }

  await context.test("every entry for paths shares one core", () => {
    addPeers(consumer);
    const lines = [
      'import { append, posixPaths } from "hodos-path"',
      'import * as E from "hodos-path/effect"',
      'import * as F from "hodos-path/fp-ts"',
      'import * as N from "hodos-path/neverthrow"',
      'const base = posixPaths.parse("abs", "dir", "/srv/")',
      'const folder = E.posixPaths.directoryFrom(["a"]).success',
      "const write = name => F.native.render(",
      "  append(append(base, folder), F.native.file(name)),",
      ")(F.PosixPathsProvider).right",
      'N.posixPaths.segment("b").map(write).map(text => console.log(text))',
    ];
    writeFileSync(join(consumer, "shared.mjs"), lines.join("\n") + "\n");
    const flags = ["--preserve-symlinks", "shared.mjs"];
    assert.equal(run(process.execPath, flags, consumer), "/srv/a/b\n");
  });

  await context.test("the twelve entries give the expected answers", () => {
    const program = "answers.mjs";
    cpSync(
      join(repository, "tools/packed-library", program),
      join(consumer, program),
    );
    const typed = join(repository, "tools/gates/packed-answers.fixtures.ts");
    // The compiler works in memory. `bun build --no-bundle`, which the job
    // oldest-node uses on Linux, printed no code here on Windows.
    const { outputText } = ts.transpileModule(readFileSync(typed, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        verbatimModuleSyntax: true,
      },
    });
    writeFileSync(join(consumer, "packed-answers.mjs"), outputText);
    const flags = ["--preserve-symlinks", program];
    assert.match(
      run(process.execPath, flags, consumer),
      /^(?:hodos-path(?:\/[a-z-]+)*: [1-9]\d* answers\n){12}$/,
    );
  });
});
