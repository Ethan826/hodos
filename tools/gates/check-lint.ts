import { ESLint } from "eslint"
import { pathFromRoot } from "./system-path.ts"
import { checkLintResults, lintInventory } from "./lint-inventory.ts"
import { verifyLock } from "./vendor-lock.ts"

const root = process.cwd()
verifyLock(root)
const expected = lintInventory(root)
const eslint = new ESLint({ cwd: root, errorOnUnmatchedPattern: false })
const results = await eslint.lintFiles(["src/**/*.ts", "test/**/*.ts"])
const errors = checkLintResults(expected, results.map(result => ({
  file: pathFromRoot(root, result.filePath), messages: result.messages,
})))
console.log(`Lint gate scanned ${results.length} files.`)
for (const error of errors) console.error(error)
if (errors.length) process.exitCode = 1
