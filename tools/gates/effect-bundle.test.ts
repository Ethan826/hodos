import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestContext } from "node:test";
import { test } from "node:test";
import { facade, repository } from "./lint-fixtures.ts";

/** The quoted absolute import paths of the two entry points. */
const main = JSON.stringify(join(repository, facade));
const adapter = JSON.stringify(join(repository, "src/facade/effect/index.ts"));

/** Text in the identifiers that Effect gives its own types. */
const effectMarker = "~effect/";
/** The keys that seal paths and names, as they stand in a bundle. */
const keys = ['Symbol("hodos/Path")', 'Symbol("hodos/Segment")'];

/** Bundles one entry module as an application would, without minifying. */
const bundle = (context: TestContext, code: string) => {
  const root = realpathSync.native(
    mkdtempSync(join(tmpdir(), "hodos-effect-")),
  );
  const removeRoot = () => {
    rmSync(root, { recursive: true, force: true });
  };
  context.after(removeRoot);
  const entry = join(root, "entry.ts");
  writeFileSync(entry, code);
  const result = spawnSync("bun", ["build", entry, "--minify-syntax"], {
    encoding: "utf8",
    maxBuffer: 1e8,
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
};

await test("the main entry holds nothing of Effect", context => {
  const whole = (entry: string) =>
    bundle(context, `import * as all from ${entry}\nconsole.log(all)`);
  const core = whole(main);
  assert.ok(core.includes("directoryFrom"));
  assert.equal(core.includes(effectMarker), false);
  assert.equal(whole(adapter).includes(effectMarker), true);
});

await test("the adapter's names and reducers omit its schemas", context => {
  const using = (member: string) =>
    bundle(
      context,
      `import { posix } from ${adapter}\nconsole.log(posix.${member})`,
    );
  const schemaMarker = "SchemaTransformation";
  assert.ok(using("PathFromString").includes(schemaMarker));
  for (const member of ["segment", "parse", "ReducerAppend"]) {
    const code = using(member);
    assert.equal(code.includes(schemaMarker), false, member);
    assert.equal(code.includes("CONIN"), false, member);
  }
});

await test("a bundle of Paths leaves out Schema", context => {
  const using = (member: string) =>
    bundle(
      context,
      `import { ${member} } from ${adapter}\nconsole.log(${member})`,
    );
  const schemaMarkers = ["~effect/Schema/Schema", "SchemaTransformation"];
  const nativeBundle = using("native");
  const pathsBundle = using("Paths");
  for (const marker of schemaMarkers) {
    assert.ok(nativeBundle.includes(marker), marker);
    assert.equal(pathsBundle.includes(marker), false, marker);
  }
});

await test("the two entries share one private key for each value", context => {
  const code = bundle(
    context,
    `import * as core from ${main}\n`
      + `import * as adapter from ${adapter}\nconsole.log(core, adapter)`,
  );
  const copies = keys.map(key => code.split(key).length - 1);
  assert.deepEqual(copies, [1, 1]);
});
