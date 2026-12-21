import assert from "node:assert/strict"
import { cpSync, mkdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { test } from "node:test"
import type { TestContext } from "node:test"
import { spawnSync } from "node:child_process"
import { fixtureProject, repository, facade } from "./lint-fixtures.ts"
import { verifyLock, parseLock } from "./vendor-lock.ts"

const lock = readFileSync(join(repository, "tools/vendor/vendor.lock.json"), "utf8")
function vendorProject(context: TestContext, files: Readonly<Record<string, string>> = {}) {
  const root = fixtureProject(context, files)
  mkdirSync(join(root, "tools"))
  cpSync(join(repository, "tools/vendor"), join(root, "tools/vendor"), { recursive: true })
  return root
}

for (const [directory, filename] of [
  ["skills-lint", "bundle.verify.js"],
  ["tarlatan-limits", "eslint.limits.rules.js"],
] satisfies Array<[string, string]>) {
  for (const plant of ["alter", "missing", "extra", "file link", "directory link"]) {
    test(`vendor ${directory} rejects ${plant}`, context => {
      const root = vendorProject(context)
      const bundle = join(root, "tools/vendor", directory)
      const file = join(bundle, filename)
      assert.ok(verifyLock(root) > 0)
      if (plant === "alter") writeFileSync(file, readFileSync(file).toString().replace("/", "!"))
      if (plant === "missing") renameSync(file, join(root, filename))
      if (plant === "extra") writeFileSync(join(bundle, "extra"), "")
      if (plant === "file link") {
        renameSync(file, join(root, filename))
        symlinkSync(join(root, filename), file)
      }
      if (plant === "directory link") {
        renameSync(bundle, join(root, directory))
        symlinkSync(join(root, directory), bundle)
      }
      assert.throws(() => verifyLock(root), /vendor/)
    })
  }
}

function processProject(context: TestContext, files: Readonly<Record<string, string>> = {}) {
  const root = vendorProject(context, files)
  const config = pathToFileURL(join(repository, "tools/gates/lint-config.js")).href
  writeFileSync(join(root, "eslint.config.js"), `import { buildLintConfig } from ${JSON.stringify(config)}
export default await buildLintConfig(import.meta.dirname)
`)
  symlinkSync(join(repository, "node_modules"), join(root, "node_modules"))
  return root
}

function markVerifier(root: string) {
  const marker = join(root, "marker")
  const verifier = join(root, "tools/vendor/skills-lint/bundle.verify.js")
  const original = readFileSync(verifier, "utf8")
  writeFileSync(verifier,
    `import {writeFileSync as mark} from "node:fs"; mark(${JSON.stringify(marker)}, "loaded")\n` + original)
  return marker
}

function runGateProcess(root: string, gate: string) {
  const result = spawnSync(process.execPath, [join(repository, "tools/gates", gate + ".ts")],
    { cwd: root, encoding: "utf8" })
  assert.equal(result.error, undefined)
  assert.equal(result.signal, null)
  return result
}

test("changed executable verifier cannot run through any gate", context => {
  const root = processProject(context)
  const marker = markVerifier(root)
  for (const gate of ["check-vendor", "check-lint", "check-recursion"]) {
    const result = runGateProcess(root, gate)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /vendor digest mismatch/)
    assert.throws(() => readFileSync(marker), { code: "ENOENT" })
  }
})

test("standalone ESLint configuration verifies the lock before loading the verifier", context => {
  const root = processProject(context)
  const config = join(root, "eslint.config.js")
  const clean = spawnSync(process.execPath, [config], { cwd: root, encoding: "utf8" })
  assert.equal(clean.status, 0, clean.stderr)
  const marker = markVerifier(root)
  const result = spawnSync(process.execPath, [config], { cwd: root, encoding: "utf8" })
  assert.equal(result.status, 1, result.stderr)
  assert.ok(result.stderr.includes("vendor digest mismatch: " + join(root, "tools/vendor/skills-lint/bundle.verify.js")), result.stderr)
  assert.throws(() => readFileSync(marker), { code: "ENOENT" })
})

const domain = "src/domain/example.ts"

test("layer gate process exits with the forbidden edge report", context => {
  const root = processProject(context, {
    [domain]: 'export { value } from "../facade/index.js"',
    [facade]: "export const value = 'path'",
  })
  const failed = runGateProcess(root, "check-layers")
  assert.equal(failed.status, 1, failed.stderr)
  assert.equal(failed.stdout, "Layer gate scanned 2 files and 1 edges.\n")
  assert.equal(failed.stderr, `forbidden-layer ${domain} -> ${facade}\n`)

  const cleanRoot = processProject(context, {
    [domain]: "export const value = 'path'",
    [facade]: 'export { value } from "../domain/example.js"',
  })
  const clean = runGateProcess(cleanRoot, "check-layers")
  assert.equal(clean.status, 0, clean.stderr)
  assert.equal(clean.stdout, "Layer gate scanned 2 files and 1 edges.\n")
  assert.equal(clean.stderr, "")
})

test("lint gate process exits with the type assertion report", context => {
  const root = processProject(context, {
    [domain]: "export const f = (x: unknown) => x as string",
  })
  const failed = runGateProcess(root, "check-lint")
  assert.equal(failed.status, 1, failed.stderr)
  assert.equal(failed.stdout, "Lint gate scanned 2 files.\n")
  assert.equal(failed.stderr, `${domain}:1 @typescript-eslint/consistent-type-assertions (2): Do not use any type assertions.\n`)

  const cleanRoot = processProject(context, {
    [domain]: "export const f = (x: string) => x",
  })
  const clean = runGateProcess(cleanRoot, "check-lint")
  assert.equal(clean.status, 0, clean.stderr)
  assert.equal(clean.stdout, "Lint gate scanned 2 files.\n")
  assert.equal(clean.stderr, "")
})

test("recursion gate process exits with the recursive component report", context => {
  const root = processProject(context, {
    [domain]: "export const f = (): string => f()",
  })
  const failed = runGateProcess(root, "check-recursion")
  assert.equal(failed.status, 1, failed.stderr)
  const summary = "Recursion audit scanned 2 files, with 0 approvals.\n"
  assert.equal(failed.stdout, summary)
  const [json, ...rest] = failed.stderr.split("\n")
  assert.ok(json)
  assert.deepEqual(rest, ["", ""])
  const report: unknown = JSON.parse(json)
  assert.ok(typeof report === "object" && report !== null)
  assert.ok("outcome" in report && "scanned" in report && "findings" in report)
  assert.ok("approved" in report && "approvalCount" in report)
  assert.equal(report.outcome, "fail")
  assert.deepEqual(report.scanned, [domain, facade])
  assert.deepEqual(report.findings, [])
  assert.deepEqual(report.approved, [])
  assert.equal(report.approvalCount, 0)
  assert.ok("files" in report && Array.isArray(report.files))
  const member = { start: 17, end: 34 }
  const call = { start: 31, end: 34 }
  const edge = { from: member, to: member, site: call, origin: call, kind: "call" }
  assert.deepEqual(report.files.map(file => [file.file, file.diagnostics]), [
    [domain, [{
      ruleId: "rigor/no-unbounded-recursion", category: "unapproved-scc", severity: 2,
      site: member, line: 1, column: 18,
      members: [member], edges: [edge], entries: [], witness: [edge],
    }]],
    [facade, []],
  ])

  const cleanRoot = processProject(context, {
    [domain]: "export const f = (): string => 'done'",
  })
  const clean = runGateProcess(cleanRoot, "check-recursion")
  assert.equal(clean.status, 0, clean.stderr)
  assert.equal(clean.stdout, summary)
  assert.equal(clean.stderr, "")
})

test("strict lock structure", () => {
  assert.ok(parseLock(lock).size === 2)
  const firstFile = /\{\s*"path": "README.md",\s*"sha256": "[a-f0-9]+"\s*\}/u.exec(lock)?.[0]
  assert.ok(firstFile)
  const firstBundle = /\{\s*"directory": "skills-lint"[\s\S]*?\n    \}/u.exec(lock)?.[0]
  assert.ok(firstBundle)
  for (const malformed of [
    "{",
    lock.replace('"schemaVersion": 1', '"schemaVersion": 1, "schemaVersion": 1'),
    lock.replace('"schemaVersion": 1', '"schemaVersion": 2'),
    lock.replace(/"sha256": "[a-f0-9]+"/u, '"sha256": "bad"'),
    lock.replace('"skills-lint"', '"unknown"'),
    lock.replace(firstBundle + ",", ""),
    lock.replace('"tarlatan-limits"', '"skills-lint"'),
    lock.replace(firstFile, firstFile + "," + firstFile),
    lock.replace('"README.md"', '"../README.md"'),
  ]) assert.throws(() => parseLock(malformed))
})
