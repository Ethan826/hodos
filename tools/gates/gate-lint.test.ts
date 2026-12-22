import assert from "node:assert/strict"
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import type { TestContext } from "node:test"
import { test } from "node:test"
import { checkGateLint, gateTestInventory } from "./gate-lint.ts"
import { processProject, runGateProcess } from "./vendor.fixtures.ts"

type Files = Readonly<Record<string, string>>

/** A project whose gate directory holds only the given files. */
const gateProject = (context: TestContext, files: Files) => {
  const root = processProject(context)
  const gates = join(root, "tools/gates")
  mkdirSync(gates)
  writeFileSync(join(gates, "tsconfig.json"), JSON.stringify({
    extends: "../../tsconfig.json", include: ["**/*"],
  }))
  for (const [name, code] of Object.entries(files)) {
    writeFileSync(join(gates, name), code)
  }
  return root
}

const clean = 'export const value = "ok"\n'
const wide = (columns: number) => "//" + "x".repeat(columns - 2) + "\n" + clean
const promise = "const value = Promise.resolve(1)\n"
const breaches = [
  { name: "a cast", line: 1,
    rule: "@typescript-eslint/consistent-type-assertions",
    bad: "export const f = (x: unknown) => x as string",
    good: "export const f = (x: string) => x" },
  { name: "a dropped promise", line: 2,
    rule: "@typescript-eslint/no-floating-promises",
    bad: promise + "value.then(String)",
    good: promise + "await value.then(String)" },
  { name: "a line of 81 columns", line: 1, rule: "limits/line-width",
    bad: wide(81), good: wide(80) },
]

for (const { name, line, rule, bad, good } of breaches) {
  for (const file of ["a.test.ts", "a.fixtures.ts"]) {
    await test(`gate lint rejects ${name} in ${file}`, context => {
      const failed = runGateProcess(
        gateProject(context, { [file]: bad }), "check-gate-lint",
      )
      assert.equal(failed.status, 1, failed.stderr)
      const [first, ...rest] = failed.stderr.trimEnd().split("\n")
      const expected = `tools/gates/${file}:${String(line)} ${rule} (2): `
      assert.ok(first?.startsWith(expected), failed.stderr)
      assert.deepEqual(rest, [])
      const passed = runGateProcess(
        gateProject(context, { [file]: good }), "check-gate-lint",
      )
      assert.equal(passed.status, 0, passed.stderr)
      assert.equal(passed.stdout, "Gate test lint scanned 1 files.\n")
    })
  }
}

await test("gate tests may use what tests may use", context => {
  const root = gateProject(context, { "a.test.ts": [
    "let total = 0",
    "for (const word of [\"a\", \"bc\"]) total += word.length",
    "export const value = await Promise.resolve(total + 41)",
  ].join("\n") })
  const result = runGateProcess(root, "check-gate-lint")
  assert.equal(result.stderr, "")
  assert.equal(result.status, 0)
})

await test("gate lint leaves other gate code alone", context => {
  const root = gateProject(context, {
    "a.test.ts": clean, "tool.ts": "throw new Error('bad')",
  })
  const result = runGateProcess(root, "check-gate-lint")
  assert.equal(result.stdout, "Gate test lint scanned 1 files.\n")
  assert.equal(result.status, 0, result.stderr)
})

await test("gate lint fails without any gate test", context => {
  const root = gateProject(context, { "tool.ts": clean })
  const result = runGateProcess(root, "check-gate-lint")
  assert.equal(result.stderr, "no gate tests found\n")
  assert.equal(result.status, 1)
})

await test("gate lint verifies the vendored rules before it loads them",
  context => {
    const root = gateProject(context, { "a.test.ts": clean })
    const rules = join(root, "tools/vendor/skills-lint/eslint.rules.js")
    writeFileSync(rules, readFileSync(rules, "utf8") + "\n")
    const result = runGateProcess(root, "check-gate-lint")
    assert.match(result.stderr, /vendor digest mismatch/)
    assert.equal(result.status, 1)
  })

await test("the gate inventory lists nested tests, fixtures and links",
  context => {
    const root = gateProject(context, {
      "b.test.ts": clean, "a.fixtures.ts": clean, "tool.ts": clean,
    })
    const gates = join(root, "tools/gates")
    mkdirSync(join(gates, "nested"))
    writeFileSync(join(gates, "nested/c.test.ts"), clean)
    symlinkSync(join(gates, "tool.ts"), join(gates, "link.test.ts"))
    assert.deepEqual(gateTestInventory(root), [
      "tools/gates/a.fixtures.ts", "tools/gates/b.test.ts",
      "tools/gates/link.test.ts", "tools/gates/nested/c.test.ts",
    ])
  })

await test("gate lint names a missing, an extra and a repeated result", () => {
  const first = { file: "a.test.ts", messages: [] }
  const extra = { file: "b.test.ts", messages: [] }
  assert.deepEqual(checkGateLint(["a.test.ts"], [first]), [])
  assert.deepEqual(checkGateLint(["a.test.ts"], []),
    ["missing result: a.test.ts"])
  assert.deepEqual(checkGateLint(["a.test.ts"], [first, extra]),
    ["extra or duplicate result: b.test.ts"])
  assert.deepEqual(checkGateLint(["a.test.ts"], [first, first]),
    ["extra or duplicate result: a.test.ts"])
})
