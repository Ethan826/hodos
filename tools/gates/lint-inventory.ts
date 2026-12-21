import { readFileSync } from "node:fs"
import { join } from "node:path"
import { readInventory } from "./inventory.ts"
import { facadePath, parseLayerTable, tablePath } from "./layer-policy.ts"

export function lintInventory(root: string) {
  const table = parseLayerTable(readFileSync(join(root, tablePath), "utf8"))
  if (!table) throw new Error("invalid layer table")
  const inventory = readInventory(root, table)
  if (inventory.findings.length) throw new Error(JSON.stringify(inventory.findings))
  return [...inventory.files.keys()]
}

export function checkResults(expected: readonly string[], scanned: readonly string[]) {
  const errors: string[] = []
  if (!expected.length || !scanned.length) errors.push("empty lint inventory or scan")
  if (!expected.includes(facadePath) || !scanned.includes(facadePath)) {
    errors.push("missing facade: " + facadePath)
  }
  const remaining = new Set(expected)
  for (const path of scanned) {
    if (!remaining.delete(path)) errors.push("extra or duplicate result: " + path)
  }
  for (const path of remaining) errors.push("missing result: " + path)
  return errors
}

export function checkLintResults(expected: readonly string[], results: readonly {
  file: string
  messages: readonly { severity: number; line?: number; ruleId: string | null; message: string }[]
}[]) {
  return [
    ...checkResults(expected, results.map(result => result.file)),
    ...results.flatMap(result => result.messages.map(message =>
      `${result.file}:${message.line} ${message.ruleId} (${message.severity}): ${message.message}`)),
  ]
}
