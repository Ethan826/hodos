import assert from "node:assert/strict";
import { test } from "node:test";
import { facade, fixtureProject, repository } from "./lint-fixtures.ts";
import { runAudit } from "./recursion-audit.ts";

/** One file of the audit's report. */
interface AuditedFile {
  readonly file: string;
  readonly diagnostics: ReadonlyArray<{ readonly category: string }>;
}

await test("direct and mutual recursion audit", context => {
  const root = fixtureProject(context, {
    "test/domain/example.ts": "export {}",
    "src/domain/direct.ts": "export const f = (): string => f()",
    "src/domain/mutual.ts":
      "export const f = (): string => g()\nconst g = (): string => f()",
  });
  const result = runAudit(root, repository);
  assert.equal(result.status, 1, JSON.stringify(result.report));
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.report.scanned, [
    "src/domain/direct.ts",
    "src/domain/mutual.ts",
    facade,
  ]);
  assert.deepEqual(result.report.approved, []);
  assert.equal(result.report.approvalCount, 0);
  assert.ok("files" in result.report && Array.isArray(result.report.files));
  const findingsIn = ({ file, diagnostics }: AuditedFile) => {
    const describe = ({ category }: AuditedFile["diagnostics"][number]) => [
      file,
      category,
    ];
    return diagnostics.map(describe);
  };
  const findings = result.report.files.flatMap(findingsIn);
  assert.deepEqual(findings, [
    ["src/domain/direct.ts", "unapproved-scc"],
    ["src/domain/mutual.ts", "unapproved-scc"],
  ]);
  const corrected = fixtureProject(context, {
    "test/domain/example.ts": "export {}",
    "src/domain/direct.ts": "export const f = (): string => 'done'",
    "src/domain/mutual.ts":
      "export const f = (): string => g()\nconst g = (): string => 'done'",
  });
  const passed = runAudit(corrected, repository);
  assert.equal(passed.status, 0, JSON.stringify(passed.report));
  assert.deepEqual(passed.errors, []);
  assert.deepEqual(passed.report.approved, []);
  assert.deepEqual(passed.report.scanned, result.report.scanned);
});
