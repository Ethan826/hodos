import { ESLint } from "eslint";
import { runGateCommand } from "./gate-command.ts";
import { pathFromRoot } from "./system-path.ts";
import { checkLintResults, lintInventory } from "./lint-inventory.ts";
import { verifyLock } from "./vendor-lock.ts";

await runGateCommand(async () => {
  const root = process.cwd();
  verifyLock(root);
  const expected = lintInventory(root);
  const eslint = new ESLint({ cwd: root, errorOnUnmatchedPattern: false });
  const results = await eslint.lintFiles(["src/**/*.ts", "test/**/*.ts"]);
  const describe = (result: ESLint.LintResult) => ({
    file: pathFromRoot(root, result.filePath),
    messages: result.messages,
  });
  const errors = checkLintResults(expected, results.map(describe));
  console.log(`Lint gate scanned ${results.length} files.`);
  for (const error of errors) console.error(error);
  if (errors.length) process.exitCode = 1;
});
