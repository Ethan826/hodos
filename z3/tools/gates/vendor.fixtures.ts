import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import type { TestContext } from "node:test";
import { pathToFileURL } from "node:url";
import { fixtureProject, repository } from "./lint-fixtures.ts";

/** A fixture project with its own copy of the vendored bundles. */
export const vendorProject = (
  context: TestContext,
  files: Readonly<Record<string, string>> = {},
) => {
  const root = fixtureProject(context, files);
  mkdirSync(join(root, "tools"));
  cpSync(join(repository, "tools/vendor"), join(root, "tools/vendor"), {
    recursive: true,
  });
  return root;
};

/** A vendored project in which the gate commands can run. */
export const processProject = (
  context: TestContext,
  files: Readonly<Record<string, string>> = {},
) => {
  const root = vendorProject(context, files);
  const config = pathToFileURL(
    join(repository, "tools/gates/lint-config.js"),
  ).href;
  writeFileSync(
    join(root, "eslint.config.js"),
    `import { buildLintConfig } from ${JSON.stringify(config)}
export default await buildLintConfig(import.meta.dirname)
`,
  );
  symlinkSync(join(repository, "node_modules"), join(root, "node_modules"));
  return root;
};

/** Makes the vendored verifier leave a file behind when it is loaded. */
export const markVerifier = (root: string) => {
  const marker = join(root, "marker");
  const verifier = join(root, "tools/vendor/skills-lint/bundle.verify.js");
  const original = readFileSync(verifier, "utf8");
  writeFileSync(
    verifier,
    `import {writeFileSync as mark} from "node:fs"; `
      + `mark(${JSON.stringify(marker)}, "loaded")\n`
      + original,
  );
  return marker;
};

/** Runs one gate command in a project, as `bun run check` does. */
export const runGateProcess = (root: string, gate: string) => {
  const result = spawnSync(
    process.execPath,
    [join(repository, "tools/gates", gate + ".ts")],
    { cwd: root, encoding: "utf8" },
  );
  assert.equal(result.error, undefined);
  assert.equal(result.signal, null);
  return result;
};
