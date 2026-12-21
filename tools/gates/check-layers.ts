import { runGate } from "./layer-gate.ts"

const result = await runGate(process.cwd())
for (const finding of result.findings) {
  console.error(finding.rule, finding.path, finding.target === undefined ? "" : "-> " + finding.target)
}
console.log(`Layer gate scanned ${result.files} files and ${result.edges} edges.`)
if (result.findings.length > 0) {
  process.exitCode = 1
}
