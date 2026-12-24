import { runGateCommand } from "./gate-command.ts";
import { runAudit } from "./recursion-audit.ts";

await runGateCommand(() => {
  const result = runAudit(process.cwd());
  console.log(
    `Recursion audit scanned ${result.report.scanned.length} files, `
      + `with ${result.report.approvalCount} approvals.`,
  );
  if (result.status !== 0 || result.errors.length) {
    console.error(JSON.stringify(result.report));
    console.error(result.stderr, ...result.errors);
    process.exitCode = 1;
  }
});
