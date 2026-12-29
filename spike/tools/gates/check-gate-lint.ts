import { ESLint } from "eslint";
import { pathFromRoot } from "./system-path.ts";
import { checkGateLint, gateTestInventory } from "./gate-lint.ts";
import { gateTestFiles } from "./lint-config.js";
import { verifyLock } from "./vendor-lock.ts";
import { runGateCommand } from "./gate-command.ts";

await runGateCommand(async () => {
  const root = process.cwd();
  verifyLock(root);
  const eslint = new ESLint({ cwd: root, errorOnUnmatchedPattern: false });
  const results = await eslint.lintFiles([...gateTestFiles]);
  const describe = (result: ESLint.LintResult) => ({
    file: pathFromRoot(root, result.filePath),
    messages: result.messages,
  });
  const errors = checkGateLint(gateTestInventory(root), results.map(describe));
  console.log(`Gate test lint scanned ${String(results.length)} files.`);
  for (const error of errors) console.error(error);
  if (errors.length > 0) process.exitCode = 1;
});
