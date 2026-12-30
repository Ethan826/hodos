import { runGateCommand } from "./gate-command.ts";
import { runGate } from "./layer-gate.ts";

await runGateCommand(async () => {
  const result = await runGate(process.cwd());
  const noTarget = "";
  for (const finding of result.findings) {
    const target =
      finding.target === undefined ? noTarget : "-> " + finding.target;
    console.error(finding.rule, finding.path, target);
  }
  console.log(
    `Layer gate scanned ${result.files} files and ${result.edges} edges.`,
  );
  if (result.findings.length > 0) {
    process.exitCode = 1;
  }
});
