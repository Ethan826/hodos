import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { facade } from "./lint-fixtures.ts";
import {
  markVerifier,
  processProject,
  runGateProcess,
} from "./vendor.fixtures.ts";

await test(
  "changed executable verifier " + "cannot run through any gate",
  context => {
    const root = processProject(context);
    const marker = markVerifier(root);
    const gates = [
      "check-vendor",
      "check-lint",
      "check-recursion",
      "check-gate-lint",
    ];
    for (const gate of gates) {
      const result = runGateProcess(root, gate);
      assert.equal(result.status, 1, result.stderr);
      assert.match(result.stderr, /vendor digest mismatch/);
      assert.doesNotMatch(result.stderr, /^Node\.js v/mu);
      assert.throws(() => readFileSync(marker), { code: "ENOENT" });
    }
  },
);

const runStandaloneConfig = (root: string) => {
  const config = pathToFileURL(join(root, "eslint.config.js")).href;
  const script = `try {
  await import(${JSON.stringify(config)})
} catch (error) {
  console.error(error)
  process.exitCode = 1
}`;
  return spawnSync(
    process.execPath,
    ["--input-type=module", "--eval", script],
    { cwd: root, encoding: "utf8" },
  );
};

await test(
  "standalone ESLint configuration verifies the lock before "
    + "loading the verifier",
  context => {
    const root = processProject(context);
    const clean = runStandaloneConfig(root);
    assert.equal(clean.status, 0, clean.stderr);
    const marker = markVerifier(root);
    const result = runStandaloneConfig(root);
    assert.equal(result.status, 1, result.stderr);
    assert.ok(
      result.stderr.includes(
        "vendor digest mismatch: "
          + join(root, "tools/vendor/skills-lint/bundle.verify.js"),
      ),
      result.stderr,
    );
    assert.doesNotMatch(result.stderr, /^Node\.js v/mu);
    assert.throws(() => readFileSync(marker), { code: "ENOENT" });
  },
);

const domain = "src/domain/example.ts";

/** One file of the audit's report, compared as it is. */
interface AuditedFile {
  readonly file: unknown;
  readonly diagnostics: unknown;
}

await test(
  "layer gate process exits " + "with the forbidden edge report",
  context => {
    const root = processProject(context, {
      [domain]: 'export { value } from "../facade/index.js"',
      [facade]: "export const value = 'path'",
    });
    const failed = runGateProcess(root, "check-layers");
    assert.equal(failed.status, 1, failed.stderr);
    assert.equal(failed.stdout, "Layer gate scanned 2 files and 1 edges.\n");
    assert.equal(failed.stderr, `forbidden-layer ${domain} -> ${facade}\n`);

    const cleanRoot = processProject(context, {
      [domain]: "export const value = 'path'",
      [facade]: 'export { value } from "../domain/example.js"',
    });
    const clean = runGateProcess(cleanRoot, "check-layers");
    assert.equal(clean.status, 0, clean.stderr);
    assert.equal(clean.stdout, "Layer gate scanned 2 files and 1 edges.\n");
    assert.equal(clean.stderr, "");
  },
);

await test(
  "lint gate process exits with " + "the type assertion report",
  context => {
    const root = processProject(context, {
      [domain]: "export const f = (x: unknown) => x as string",
    });
    const failed = runGateProcess(root, "check-lint");
    assert.equal(failed.status, 1, failed.stderr);
    assert.equal(failed.stdout, "Lint gate scanned 2 files.\n");
    assert.equal(
      failed.stderr,
      `${domain}:1 @typescript-eslint/consistent-type-assertions `
        + `(2): Do not use any type assertions.\n`,
    );

    const cleanRoot = processProject(context, {
      [domain]: "export const f = (x: string) => x",
    });
    const clean = runGateProcess(cleanRoot, "check-lint");
    assert.equal(clean.status, 0, clean.stderr);
    assert.equal(clean.stdout, "Lint gate scanned 2 files.\n");
    assert.equal(clean.stderr, "");
  },
);

await test(
  "recursion gate process exits with the recursive component " + "report",
  context => {
    const root = processProject(context, {
      [domain]: "export const f = (): string => f()",
    });
    const failed = runGateProcess(root, "check-recursion");
    assert.equal(failed.status, 1, failed.stderr);
    const summary = "Recursion audit scanned 2 files, with 0 approvals.\n";
    assert.equal(failed.stdout, summary);
    const [json, ...rest] = failed.stderr.split("\n");
    assert.ok(json);
    assert.deepEqual(rest, ["", ""]);
    const report: unknown = JSON.parse(json);
    assert.ok(typeof report === "object" && report !== null);
    assert.ok(
      "outcome" in report && "scanned" in report && "findings" in report,
    );
    assert.ok("approved" in report && "approvalCount" in report);
    assert.equal(report.outcome, "fail");
    assert.deepEqual(report.scanned, [domain, facade]);
    assert.deepEqual(report.findings, []);
    assert.deepEqual(report.approved, []);
    assert.equal(report.approvalCount, 0);
    assert.ok("files" in report && Array.isArray(report.files));
    const member = { start: 17, end: 34 };
    const call = { start: 31, end: 34 };
    const edge = {
      from: member,
      to: member,
      site: call,
      origin: call,
      kind: "call",
    };
    const describe = (audited: AuditedFile) => [
      audited.file,
      audited.diagnostics,
    ];
    assert.deepEqual(report.files.map(describe), [
      [
        domain,
        [
          {
            ruleId: "rigor/no-unbounded-recursion",
            category: "unapproved-scc",
            severity: 2,
            site: member,
            line: 1,
            column: 18,
            members: [member],
            edges: [edge],
            entries: [],
            witness: [edge],
          },
        ],
      ],
      [facade, []],
    ]);

    const cleanRoot = processProject(context, {
      [domain]: "export const f = (): string => 'done'",
    });
    const clean = runGateProcess(cleanRoot, "check-recursion");
    assert.equal(clean.status, 0, clean.stderr);
    assert.equal(clean.stdout, summary);
    assert.equal(clean.stderr, "");
  },
);
