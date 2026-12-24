import type { Dirent } from "node:fs";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { pathFromRoot } from "./system-path.ts";
import type { LintResult } from "./lint-inventory.ts";
import { describeMessages, reconcile } from "./lint-inventory.ts";

const gates = "tools/gates";
const testSuffix = ".test.ts";
const fixtureSuffix = ".fixtures.ts";

/** What the gate directory holds, read without ESLint. */
export interface GateInventory {
  /** The gate tests and their fixtures, as paths from the project. */
  readonly files: ReadonlyArray<string>;
  /** Links and special files, and folders named like a gate test. */
  readonly nonregular: ReadonlyArray<string>;
}

const isTest = (path: string) => path.endsWith(testSuffix);
const isLinted = (path: string) => isTest(path) || path.endsWith(fixtureSuffix);

/**
 * Lists the gate directory of a project, nested folders included. ESLint and
 * the listing both read through a link, so a linked file looks like any other
 * by its results. Every link is therefore reported, whatever its name.
 */
export const gateTestInventory = (root: string): GateInventory => {
  const pathOf = (entry: Dirent) =>
    pathFromRoot(root, join(entry.parentPath, entry.name));
  const isNonregular = (entry: Dirent) =>
    !entry.isFile() && (!entry.isDirectory() || isLinted(entry.name));
  const isRegular = (entry: Dirent) => entry.isFile();
  const entries = readdirSync(join(root, gates), {
    recursive: true,
    withFileTypes: true,
  });
  return {
    files: entries.filter(isRegular).map(pathOf).filter(isLinted).sort(),
    nonregular: entries.filter(isNonregular).map(pathOf).sort(),
  };
};

/**
 * Every reason to fail the lint of the gate tests. Fixtures alone are not
 * enough: at least one file must be a test.
 */
export const checkGateLint = (
  { files, nonregular }: GateInventory,
  results: ReadonlyArray<LintResult>,
): ReadonlyArray<string> => {
  const fileOf = (result: LintResult) => result.file;
  const refuse = (path: string) => "nonregular gate test: " + path;
  return [
    ...(files.some(isTest) ? [] : ["no gate tests found"]),
    ...nonregular.map(refuse),
    ...reconcile(files, results.map(fileOf)),
    ...results.flatMap(describeMessages),
  ];
};
