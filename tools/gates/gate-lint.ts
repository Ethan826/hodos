import type { Dirent } from "node:fs"
import { readdirSync } from "node:fs"
import { join, relative } from "node:path"
import type { LintResult } from "./lint-inventory.ts"
import { describeMessages, reconcile } from "./lint-inventory.ts"

const gates = "tools/gates"
const suffixes = [".test.ts", ".fixtures.ts"]

/**
 * Lists the gate tests and their fixtures under a project, read from the
 * directory and not from ESLint. An entry of any kind counts, so a link or
 * a folder with such a name shows up as a missing result.
 */
export const gateTestInventory = (root: string): ReadonlyArray<string> => {
  const pathOf = (entry: Dirent) =>
    relative(root, join(entry.parentPath, entry.name))
  const isGateTest = (path: string) => {
    const endsPath = (suffix: string) => path.endsWith(suffix)
    return suffixes.some(endsPath)
  }
  const entries = readdirSync(join(root, gates), {
    recursive: true, withFileTypes: true,
  })
  return entries.map(pathOf).filter(isGateTest).sort()
}

/** Every reason to fail the lint of the gate tests. */
export const checkGateLint = (
  expected: ReadonlyArray<string>, results: ReadonlyArray<LintResult>,
): ReadonlyArray<string> => {
  const fileOf = (result: LintResult) => result.file
  const empty = expected.length === 0 ? ["no gate tests found"] : []
  return [
    ...empty, ...reconcile(expected, results.map(fileOf)),
    ...results.flatMap(describeMessages),
  ]
}
