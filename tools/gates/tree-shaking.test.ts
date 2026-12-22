import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { TestContext } from "node:test"
import { test } from "node:test"
import { facade, repository } from "./lint-fixtures.ts"

const facadeModule = JSON.stringify(join(repository, facade))

/** Bundles one entry module as an application would, without minifying. */
const bundle = (context: TestContext, code: string) => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "hodos-shake-")))
  const removeRoot = () => { rmSync(root, { recursive: true, force: true }) }
  context.after(removeRoot)
  const entry = join(root, "entry.ts")
  writeFileSync(entry, code)
  const result = spawnSync("bun", ["build", entry, "--minify-syntax"], {
    encoding: "utf8",
  })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}

const importing = (name: string) =>
  `import { ${name} } from ${facadeModule}\nconsole.log(${name})`

const faults = ["EmptySegment", "ForbiddenCharacter", "UnpairedSurrogate"]
const endpoints = ['"dir"', '"file"', '"trailingSlash"', '"noTrailingSlash"']
const paths = ["hodos/Path"]

/** What a bundle of one export must hold, and what it must leave out. */
const cases = [
  { name: "textOf", keeps: ["textOf"],
    drops: [...faults, ...endpoints, ...paths] },
  { name: "segmentsOf", keeps: paths, drops: [...faults, ...endpoints] },
  { name: "anchorOf", keeps: paths, drops: [...faults, ...endpoints] },
  { name: "endpointOf", keeps: paths, drops: [...faults, ...endpoints] },
  { name: "targetOf", keeps: paths, drops: [...faults, ...endpoints] },
  { name: "equals", keeps: paths, drops: [...faults, ...endpoints] },
  { name: "append", keeps: paths, drops: [...faults, ...endpoints] },
  { name: "posix", keeps: [...faults, ...paths, '"dir"', '"file"'],
    drops: ['"trailingSlash"', '"noTrailingSlash"'] },
  { name: "url",
    keeps: [...faults, ...paths, '"trailingSlash"', '"noTrailingSlash"'],
    drops: ['"dir"', '"file"'] },
]

const readerFaults = ["InvalidRoot", "WrongAnchor", "WrongEndpoint"]
const posixRule = "[/\\0]"
const urlRule = "\\p{ASCII}"
const admissionRules = [...faults, posixRule, urlRule]
const constructors = ["posix.directory", "posix.file", "url.directory",
  "url.file", "posix.empty", "posix.root", "url.empty", "url.root"]
const constructorCase = (name: string) => ({ name, keeps: paths,
  drops: [...admissionRules, ...readerFaults] })
const members = [
  ...constructors.map(constructorCase),
  { name: "posix.render", keeps: paths,
    drops: [...admissionRules, ...readerFaults, '"trailingSlash"'] },
  { name: "posix.segment", keeps: [...faults, posixRule],
    drops: [...paths, ...readerFaults, ...endpoints, urlRule] },
  { name: "posix.parse", keeps: [...faults, ...readerFaults, ...paths],
    drops: ['"trailingSlash"', "{2,}", urlRule] },
  { name: "posix.parseLenient", keeps: [...readerFaults, "{2,}"],
    drops: ['"trailingSlash"', urlRule] },
  { name: "url.segment", keeps: [...faults, urlRule],
    drops: [...paths, ...readerFaults, ...endpoints, posixRule] },
  { name: "posix.directoryFrom", keeps: [...faults, ...paths, posixRule],
    drops: [...readerFaults, urlRule] },
  { name: "url.directoryFrom", keeps: [...faults, ...paths, urlRule],
    drops: [...readerFaults, posixRule] },
]

for (const { name, keeps, drops } of members) {
  await test("a bundle of " + name + " alone leaves out the rest", context => {
    const [target = ""] = name.split(".")
    const code = bundle(context, `import { ${target} } from ${facadeModule}\n`
      + `console.log(${name})`)
    const isHeld = (text: string) => code.includes(text)
    assert.deepEqual(keeps.filter(isHeld), keeps, "holds what it needs")
    assert.deepEqual(drops.filter(isHeld), [], "holds nothing else")
  })
}

for (const { name, keeps, drops } of cases) {
  await test("a bundle of " + name + " leaves out the rest", context => {
    const code = bundle(context, importing(name))
    const isHeld = (text: string) => code.includes(text)
    assert.deepEqual(keeps.filter(isHeld), keeps, "holds what it needs")
    assert.deepEqual(drops.filter(isHeld), [], "holds nothing else")
  })
}

await test("a bundle of the whole library leaves out the instances",
  context => {
    const code = bundle(context,
      `import * as hodos from ${facadeModule}\nconsole.log(hodos)`)
    const isHeld = (text: string) => code.includes(text)
    assert.ok(isHeld("directoryFrom"))
    const instances = ["initialValue", "optionMonad", "resultMonad", "ap:"]
    assert.deepEqual(instances.filter(isHeld), [])
  })
