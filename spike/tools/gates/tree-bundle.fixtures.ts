import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestContext } from "node:test";
import { facade, repository } from "./lint-fixtures.ts";

/** The entry module's quoted absolute import path. */
export const facadeModule = JSON.stringify(join(repository, facade));

/** Bundles one entry module as an application would, without minifying. */
export const bundle = (
  context: TestContext,
  code: string,
  options: ReadonlyArray<string> = [],
) => {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), "hodos-shake-")));
  const removeRoot = () => {
    rmSync(root, { recursive: true, force: true });
  };
  context.after(removeRoot);
  const entry = join(root, "entry.ts");
  writeFileSync(entry, code);
  const result = spawnSync(
    "bun",
    ["build", entry, "--minify-syntax", ...options],
    {
      encoding: "utf8",
    },
  );
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
};
