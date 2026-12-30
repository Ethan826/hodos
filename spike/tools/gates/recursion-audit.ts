import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { facadePath } from "./layer-policy.ts";
import { checkResults, lintInventory } from "./lint-inventory.ts";
import { verifyLock } from "./vendor-lock.ts";

/** Captures exactly the source portion of the layer inventory. */
export const auditInventory = (directory: string) =>
  lintInventory(directory).filter(isSource);

const isSource = (path: string) => path.startsWith("src/");

export function runAudit(directory: string, vendorRoot = directory) {
  verifyLock(vendorRoot);
  const root = realpathSync.native(directory);
  const expected = auditInventory(root);
  const temporary = mkdtempSync(join(tmpdir(), "hodos-approvals-"));
  try {
    const approvals = join(temporary, "approvals.json");
    writeFileSync(
      approvals,
      JSON.stringify({ schemaVersion: 1, boundedRecursions: [] }),
    );
    const result = spawnSync(
      process.execPath,
      [
        join(vendorRoot, "tools/vendor/skills-lint/recursion.audit.js"),
        "--root",
        root,
        "--source-root",
        "src",
        "--approvals",
        approvals,
        "--min-files",
        "1",
        "--expect-file",
        facadePath,
      ],
      { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 },
    );
    if (result.error) throw result.error;
    const report: unknown = JSON.parse(result.stdout);
    if (
      typeof report !== "object"
      || report === null
      || !("scanned" in report)
      || !Array.isArray(report.scanned)
      || !report.scanned.every(path => typeof path === "string")
      || !("approved" in report)
      || !Array.isArray(report.approved)
      || !("approvalCount" in report)
    )
      throw new Error("invalid audit report");
    const errors = checkResults(expected, report.scanned);
    if (report.approved.length || report.approvalCount !== 0)
      errors.push("unexpected recursion approvals");
    return {
      report: {
        ...report,
        scanned: report.scanned,
        approved: report.approved,
        approvalCount: report.approvalCount,
      },
      errors,
      status: result.status,
      stderr: result.stderr,
    };
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}
