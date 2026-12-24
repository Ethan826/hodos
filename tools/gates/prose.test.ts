import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import type { TestContext } from "node:test"
import { repository } from "./lint-fixtures.ts"

/** Runs the prose gate on one file that has the given text. */
const gate = (context: TestContext, text: string) => {
  const directory = mkdtempSync(join(tmpdir(), "hodos-prose-"))
  context.after(() => { rmSync(directory, { recursive: true }) })
  const file = join(directory, "page.md")
  writeFileSync(file, text)
  return spawnSync("bash", ["tools/prose/check.sh", file], {
    cwd: repository, encoding: "utf8",
  })
}

/** Two tells in one paragraph, which the linter blocks. */
const refused = "The core is pure, total and dependency-free. "
  + "The facade holds no decisions."

await test("the prose gate refuses a blocking tell", context => {
  const result = gate(context, "# Page\n\n" + refused + "\n")
  assert.equal(result.status, 1, result.stderr)
  assert.match(result.stdout, /BLOCK/)
})

await test("the prose gate accepts plain prose", context => {
  const result = gate(context, "# Page\n\nThe facade calls the core.\n")
  assert.equal(result.status, 0, result.stdout + result.stderr)
})
