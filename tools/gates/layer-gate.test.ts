import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { test } from "node:test"
import type { TestContext } from "node:test"
import { runGate } from "./layer-gate.ts"
import { judgeGraph, parseLayerTable } from "./layer-policy.ts"
import type { Finding, GraphModule } from "./layer-policy.ts"

const tableText = readFileSync(new URL("../../architecture.layers.json", import.meta.url), "utf8")
const facade = "src/facade/index.ts"
const domain = "src/domain/example.ts"
const format = "src/format/example.ts"
const features = "src/features/target.ts"
const targetCode = "export type T = string; export const value = 1; export default value"
type Files = Readonly<Record<string, string>>

function project(context: TestContext, files: Files, options: {
  readonly omitFacade?: boolean
  readonly table?: string
  readonly setup?: (root: string) => void
} = {}): string {
  const root = mkdtempSync(join(tmpdir(), "hodos-layer-gate-"))
  context.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, "src"))
  const contents = {
    "architecture.layers.json": options.table ?? tableText,
    "package.json": JSON.stringify({
      name: "fixture", type: "module", dependencies: { effect: "1.0.0", other: "1.0.0" },
    }),
    ...(options.omitFacade ? {} : { [facade]: targetCode }),
    ...files,
  }
  for (const [path, code] of Object.entries(contents)) {
    const destination = join(root, path)
    mkdirSync(dirname(destination), { recursive: true })
    writeFileSync(destination, code)
  }
  options.setup?.(root)
  return root
}

async function checkProject(context: TestContext, files: Files, expected: readonly Finding[],
  options?: Parameters<typeof project>[2]): Promise<void> {
  const result = await runGate(project(context, files, options))
  assert.deepEqual(result.findings, expected)
}

function edge(rule: string, path: string, target: string): Finding {
  return { rule, path, target }
}

// Independent literal oracle for all 36 ordered pairs in docs/architecture.md.
// The Format-to-Features cell is false for a value import.
const valueVerdicts = {
  domain:   { domain: true,  features: false, format: false, runtime: false, program: false, facade: false },
  features: { domain: true,  features: true,  format: false, runtime: false, program: false, facade: false },
  format:   { domain: true,  features: false, format: true,  runtime: false, program: false, facade: false },
  runtime:  { domain: true,  features: false, format: false, runtime: true,  program: false, facade: false },
  program:  { domain: true,  features: true,  format: true,  runtime: true,  program: true,  facade: false },
  facade:   { domain: true,  features: true,  format: true,  runtime: false, program: true,  facade: true },
}

for (const [from, verdicts] of Object.entries(valueVerdicts)) {
  for (const [to, allowed] of Object.entries(verdicts)) {
    test(`value layer edge ${from} -> ${to}`, async context => {
      const path = `src/${from}/example.ts`
      const target = `src/${to}/target.ts`
      const rule = from === "format" && to === "features" ? "type-only-edge" : "forbidden-layer"
      await checkProject(context, {
        [path]: `import { value } from "../${to}/target.js"; export { value }`,
        [target]: targetCode,
      }, allowed ? [] : [edge(rule, path, target)])
      if (!allowed) {
        await checkProject(context, {
          [path]: 'import { value } from "../domain/target.js"; export { value }',
          "src/domain/target.ts": targetCode,
        }, [])
      }
    })
    test(`type layer edge ${from} -> ${to}`, async context => {
      const path = `src/${from}/example.ts`
      const target = `src/${to}/target.ts`
      const typeAllowed = allowed || (from === "format" && to === "features")
      await checkProject(context, {
        [path]: `import type { T } from "../${to}/target.js"; export type Result = T`,
        [target]: targetCode,
      }, typeAllowed ? [] : [edge("forbidden-layer", path, target)])
      if (!typeAllowed) {
        await checkProject(context, {
          [path]: 'import type { T } from "../domain/target.js"; export type Result = T',
          "src/domain/target.ts": targetCode,
        }, [])
      }
    })
  }
}

const packageFiles: Files = {
  "node_modules/effect/package.json": JSON.stringify({
    name: "effect", version: "1.0.0", type: "module",
    exports: { ".": "./dist/index.js", "./Combiner": "./dist/Combiner.js" },
  }),
  "node_modules/effect/dist/index.js": "export const value = 1",
  "node_modules/effect/dist/Combiner.js": "export const value = 1",
  "node_modules/other/package.json": JSON.stringify({
    name: "other", version: "1.0.0", type: "module", main: "./index.js",
  }),
  "node_modules/other/index.js": "export const value = 1",
}

const externalTargets: readonly (readonly [string, string, string | undefined])[] = [
  ["effect", "node_modules/effect/dist/index.js", "facade"],
  ["effect/Combiner", "node_modules/effect/dist/Combiner.js", "facade"],
  ["other", "node_modules/other/index.js", undefined],
  ["node:path", "node:path", "runtime"],
  ["path", "path", "runtime"],
]

for (const layer of Object.keys(valueVerdicts)) {
  for (const [specifier, target, permittedLayer] of externalTargets) {
    for (const kind of ["value", "type"]) {
      test(`${kind} import of ${specifier} from ${layer}`, async context => {
        const path = `src/${layer}/example.ts`
        const statement = kind === "type"
          ? `import type * as External from "${specifier}"; export type Result = typeof External`
          : `import "${specifier}"`
        const allowed = layer === permittedLayer
        const packages = specifier === "path" || specifier === "node:path" ? {} : packageFiles
        await checkProject(context, { ...packages, [path]: statement },
          allowed ? [] : [edge("forbidden-target", path, target)])
        if (!allowed) {
          const corrected = permittedLayer === undefined
            ? { [path]: 'import "../domain/target.js"', "src/domain/target.ts": targetCode }
            : { ...packages, [`src/${permittedLayer}/example.ts`]: statement }
          await checkProject(context, corrected, [])
        }
      })
    }
  }
}

const featureSpecifier = "../features/target.js"
const typeSpellings = [
  `import type { T } from "${featureSpecifier}"; export type Result = T`,
  `export type { T } from "${featureSpecifier}"`,
  `export type * from "${featureSpecifier}"`,
  `export type Result = import("${featureSpecifier}").T`,
]
for (const statement of typeSpellings) {
  test(`Format accepts ${statement}`, async context => {
    await checkProject(context, { [format]: statement, [features]: targetCode }, [])
    await checkProject(context, {
      [format]: statement + `; import "${featureSpecifier}"`, [features]: targetCode,
    }, [edge("type-only-edge", format, features)])
  })
}

test("type expression followed by literal dynamic import of the same Features module", async context => {
  await checkProject(context, {
    [format]: `export type Result = import("${featureSpecifier}").T; void import("${featureSpecifier}")`,
    [features]: targetCode,
  }, [edge("type-only-edge", format, features)])
  await checkProject(context, {
    [format]: `export type Result = import("${featureSpecifier}").T`, [features]: targetCode,
  }, [])
})

for (const [statement, corrected] of [
  ['import { type T } from "./target.js"', 'import type { T } from "./target.js"'],
  ['import { type T as Alias, type T } from "./target.js"', 'import type { T as Alias, T } from "./target.js"'],
  ['export { type T } from "./target.js"', 'export type { T } from "./target.js"'],
  ['export { type T as Alias, type T } from "./target.js"', 'export type { T as Alias, T } from "./target.js"'],
]) {
  test(`refuse ${statement}`, async context => {
    assert.ok(statement !== undefined && corrected !== undefined)
    await checkProject(context, { [domain]: statement, "src/domain/target.ts": targetCode },
      [edge("inline-type-only", domain, "./target.js")])
    await checkProject(context, { [domain]: corrected, "src/domain/target.ts": targetCode }, [])
  })
}

test("allow an all-inline type export of a local binding", async context => {
  await checkProject(context, { [domain]: "type T = string; export { type T }" }, [])
  await checkProject(context, { [domain]: "type T = string; export type { T }" }, [])
})

test("inline types mixed with value specifiers are allowed on value edges", async context => {
  for (const statement of [
    'import { value, type T } from "./target.js"',
    'export { value, type T } from "./target.js"',
    'import value, { type T } from "./target.js"',
  ]) {
    await checkProject(context, { [domain]: statement, "src/domain/target.ts": targetCode }, [])
  }
})

for (const statement of [
  `import value, { type T } from "${featureSpecifier}"`,
  `import {} from "${featureSpecifier}"`,
  `export {} from "${featureSpecifier}"`,
]) {
  test(`runtime edge disguised as type-only: ${statement}`, async context => {
    await checkProject(context, { [format]: statement, [features]: targetCode },
      [edge("type-only-edge", format, features)])
    await checkProject(context, { [format]: `import type { T } from "${featureSpecifier}"`, [features]: targetCode }, [])
  })
}

test("triple-slash path references are forbidden even within a layer", async context => {
  await checkProject(context, {
    [domain]: '/// <reference path="./target.ts" />\nexport {}',
    "src/domain/target.ts": targetCode,
  }, [edge("triple-slash-path", domain, "./target.ts")])
  await checkProject(context, { [domain]: 'import type { T } from "./target.js"', "src/domain/target.ts": targetCode }, [])
})

for (const layer of ["domain", "runtime"]) {
  for (const [kind, target] of [["lib", "es2022"], ["types", "node"]] satisfies Array<[string, string]>) {
    for (const prefix of ["", 'preserve="true" ', 'resolution-mode="import" ']) {
      test(`${layer} refuses triple-slash ${prefix}${kind} references`, async context => {
        const path = `src/${layer}/reference.ts`
        const expected = [edge("triple-slash-" + kind, path, target)]
        if (kind === "types") expected.push(edge("unresolved-import", path, target))
        await checkProject(context, {
          [path]: `/// <reference ${prefix}${kind}="${target}" />\nexport {}`,
        }, expected)
        await checkProject(context, { [path]: "export {}" }, [])
      })
    }
  }
}

for (const statement of [
  'import "../facade/index.js"',
  'import type { T } from "../facade/index.js"',
  'export type Result = import("../facade/index.js").T',
  'export { value } from "../facade/index.js"',
  'void import("../facade/index.js")',
  'import index = require("../facade/index.js")',
  'import "../../src/domain/../facade/index.js"',
]) {
  test(`Domain cannot use Facade via ${statement}`, async context => {
    await checkProject(context, { [domain]: statement }, [edge("forbidden-layer", domain, facade)])
    await checkProject(context, {
      [domain]: statement.replaceAll("facade/index", "domain/target"),
      "src/domain/target.ts": targetCode,
    }, [])
  })
}

test("comments and strings are not imports", async context => {
  const root = project(context, {
    [domain]: '// import "../facade/index.js"\nexport const text = \'import "../facade/index.js"\'',
  })
  assert.deepEqual(await runGate(root), { findings: [], files: 2, edges: 0 })
})

for (const [specifier, target, code] of [
  ["../../tools/target.js", "tools/target.ts", targetCode],
  ["../../package.json", "package.json", '{"name":"fixture","type":"module"}'],
  ["../../node_modules/effect/dist/index.js", "node_modules/effect/dist/index.js", "export const value = 1"],
]) {
  test(`relative import outside inventory: ${specifier}`, async context => {
    assert.ok(specifier !== undefined && target !== undefined && code !== undefined)
    const path = "src/facade/example.ts"
    await checkProject(context, { ...packageFiles, [path]: `import "${specifier}"`, [target]: code },
      [edge("forbidden-target", path, target)])
    await checkProject(context, {
      [path]: 'import "../domain/target.js"', "src/domain/target.ts": targetCode,
    }, [])
  })
}

test("unresolved import", async context => {
  const files = { [domain]: 'import "./missing.js"' }
  await checkProject(context, files, [edge("unresolved-import", domain, "./missing.js")])
  await checkProject(context, { ...files, "src/domain/missing.ts": targetCode }, [])
})

test("cycle within Domain", async context => {
  const first = "src/domain/first.ts"
  const second = "src/domain/second.ts"
  const files = { [first]: 'import "./second.js"', [second]: 'import "./first.js"' }
  await checkProject(context, files, [edge("import-cycle", first, second), edge("import-cycle", second, first)])
  await checkProject(context, { ...files, [second]: "export {}" }, [])
})

for (const [path, rule] of [
  ["src/domain/readme.txt", "invalid-source-extension"],
  ["src/domain/target.js", "invalid-source-extension"],
  ["src/domain/types.d.ts", "invalid-source-extension"],
  ["src/domain/.hidden.ts", "hidden-entry"],
  ["src/loose.ts", "outside-layer"],
  ["src/unknown/target.ts", "undeclared-layer"],
]) {
  test(`illegal source entry ${path}`, async context => {
    assert.ok(path !== undefined && rule !== undefined)
    const findingPath = rule === "undeclared-layer" ? "src/unknown" : path
    await checkProject(context, { [path]: "export {}" }, [{ rule, path: findingPath }])
    await checkProject(context, { [domain]: "export {}" }, [])
  })
}

test("an empty undeclared layer fails", async context => {
  await checkProject(context, {}, [{ rule: "undeclared-layer", path: "src/unknown" }], {
    setup: root => mkdirSync(join(root, "src/unknown")),
  })
  await checkProject(context, {}, [], { setup: root => mkdirSync(join(root, "src/domain")) })
})

for (const [path, destination] of [
  ["src/facade/link.ts", "src/facade/index.ts"],
  ["src/facade/link-directory", "src/facade"],
  ["src/facade/.DS_Store", "src/facade/index.ts"],
  ["src/domain", "src/facade"],
]) {
  test(`symbolic link ${path}`, async context => {
    assert.ok(path !== undefined && destination !== undefined)
    await checkProject(context, {}, [{ rule: "symbolic-link", path }], {
      setup: root => symlinkSync(join(root, destination), join(root, path)),
    })
    await checkProject(context, {}, [])
  })
}

test("regular Finder files are ignored", async context => {
  await checkProject(context, {
    "src/.DS_Store": "", "src/domain/.DS_Store": "", "test/.DS_Store": "",
  }, [])
})

test("a directory named .DS_Store fails", async context => {
  await checkProject(context, {}, [{ rule: "hidden-entry", path: "src/facade/.DS_Store" }], {
    setup: root => mkdirSync(join(root, "src/facade/.DS_Store")),
  })
  await checkProject(context, { "src/facade/.DS_Store": "" }, [])
})

test("hidden directory fails even if empty", async context => {
  await checkProject(context, {}, [{ rule: "hidden-entry", path: "src/facade/.hidden" }], {
    setup: root => mkdirSync(join(root, "src/facade/.hidden")),
  })
  await checkProject(context, {}, [])
})

test("layer-local tests and their compiler project are admitted", async context => {
  const path = "test/domain/example.ts"
  const root = project(context, { [path]: "", "test/tsconfig.json": "{}" })
  assert.deepEqual(await runGate(root), { findings: [], files: 2, edges: 0 })
  await checkProject(context, { "test/example.ts": "" }, [
    { rule: "outside-layer", path: "test/example.ts" },
  ])
})

test("missing facade and empty inventory", async context => {
  await checkProject(context, { [domain]: "export {}" }, [{ rule: "missing-facade", path: facade }],
    { omitFacade: true })
  await checkProject(context, {}, [
    { rule: "empty-inventory", path: "src" }, { rule: "missing-facade", path: facade },
  ], { omitFacade: true })
  await checkProject(context, { "test/domain/example.ts": "export {}" }, [
    { rule: "empty-inventory", path: "src" }, { rule: "missing-facade", path: facade },
  ], { omitFacade: true })
  await checkProject(context, { [domain]: "export {}" }, [])
  await checkProject(context, {}, [])
})

test("pure policy checks equality of inventory and graph", () => {
  const table = parseLayerTable(tableText)
  assert.ok(table)
  const inventory = new Map([[facade, "facade"], [domain, "domain"]])
  const facadeModule: GraphModule = { source: facade, dependencies: [] }
  const domainModule: GraphModule = { source: domain, dependencies: [] }
  const extraModule: GraphModule = { source: "src/domain/extra.ts", dependencies: [] }
  const complete = [facadeModule, domainModule]
  assert.deepEqual(judgeGraph(table, inventory, [facadeModule]), [{ rule: "missing-from-graph", path: domain }])
  assert.deepEqual(judgeGraph(table, inventory, [...complete, extraModule]),
    [{ rule: "extra-in-graph", path: extraModule.source }])
  assert.deepEqual(judgeGraph(table, inventory, []), [
    { rule: "missing-from-graph", path: facade }, { rule: "missing-from-graph", path: domain },
  ])
  assert.deepEqual(judgeGraph(table, inventory, [domainModule]), [{ rule: "missing-from-graph", path: facade }])
  assert.deepEqual(judgeGraph(table, inventory, complete), [])
})

const validTable = {
  domain: [], features: ["domain"], format: ["domain", "features"],
  runtime: ["domain"], program: ["domain", "features", "format", "runtime"],
  facade: ["domain", "features", "format", "program"],
}

for (const [name, table] of [
  ["unknown layer key", JSON.stringify({ ...validTable, unknown: [] })],
  ["unknown target", JSON.stringify({ ...validTable, domain: ["unknown"] })],
  ["missing layer", JSON.stringify({ domain: [], features: [], format: [], runtime: [], facade: [] })],
  ["duplicate entry", JSON.stringify({ ...validTable, features: ["domain", "domain"] })],
  ["non-array value", JSON.stringify({ ...validTable, domain: "domain" })],
  ["non-string target", JSON.stringify({ ...validTable, runtime: [123] })],
  ["invalid JSON", "{"],
]) {
  test(`invalid layer table: ${name}`, async context => {
    assert.ok(table !== undefined)
    await checkProject(context, {}, [{ rule: "invalid-layer-table", path: "architecture.layers.json" }], { table })
    await checkProject(context, {}, [], { table: JSON.stringify(validTable) })
  })
}
