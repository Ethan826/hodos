import assert from "node:assert/strict"
import { ESLint } from "eslint"
import { relative } from "node:path"
import { test } from "node:test"
import { buildLintConfig, adaptConfig } from "./lint-config.js"
import { fixtureProject, repository, facade } from "./lint-fixtures.ts"
import { checkLintResults, checkResults } from "./lint-inventory.ts"
import { runAudit } from "./recursion-audit.ts"
import { inspectSyntax } from "./source-syntax.ts"
import { layerNames } from "./layer-policy.ts"
import type { Linter } from "eslint"

type Diagnostic = readonly [number, string | null, string, number]
interface Row {
  readonly name: string
  readonly places: readonly string[]
  readonly bad: string
  readonly good: string
}
const core = ["src/domain", "src/features"]
const outer = ["src/format", "src/runtime", "src/program", "src/facade"]
const domain = ["src/domain"]
const all = layerNames.map(layer => "src/" + layer)
const both = ["src/domain", "test"]
const sourcePair = ["src/domain", "src/runtime"]
const switches = ["src/domain", "src/runtime", "test"]
const tagged = 'type T = { readonly _tag: "A" } | { readonly _tag: "B" }\n'
const tagGood = tagged + 'export const f = (t: T) => {\n  switch (t._tag) {\n    case "A": return true\n    case "B": return false\n  }\n}'
const guardedTag = 'type T = { readonly success: string } | '
  + '{ readonly failure: string }\n'
  + 'export const f = (t: T) => "success" in t'
const testPlace = (layer: string) => "test/" + layer
const outsideCore = [...outer, ...layerNames.map(testPlace)]
const facadePlaces = ["src/facade", "test/facade"]
const common = 'export const value = "ok"'
const restrictedGlobals = ["globalThis", "eval", "Function", "Date", "Set", "Map", "WeakSet", "WeakMap", "Math", "Reflect", "Intl"]
const localeMembers = ["localeCompare", "toLocaleUpperCase", "toLocaleLowerCase", "toLocaleString"]
const localeArgs = (name: string) => name === "localeCompare" ? '"a"' : ""
const localeDestructure = (name: string) =>
  `interface Receiver { readonly ${name}: () => string }\nexport const f = ({ ${name} }: Receiver) => ${name}()`
const rows: Row[] = [
  { name: "loop", places: domain, bad: "for (;;) { break }", good: common },
  { name: "let", places: domain, bad: "let x = 1\nexport { x }", good: "export const x = 1" },
  { name: "mutate", places: domain, bad: "export const f = (x: Array<string>) => x.push('a')", good: "export const f = (x: ReadonlyArray<string>) => [...x, 'a']" },
  { name: "throw", places: domain, bad: "throw new Error('bad')", good: common },
  { name: "try", places: domain, bad: "try { String(1) } finally { String(0) }", good: common },
  { name: "instanceof", places: domain, bad: "export const f = (x: unknown) => x instanceof Error", good: "export const f = (x: unknown) => typeof x === 'string'" },
  { name: "index", places: domain, bad: "export const f = (x: ReadonlyArray<string>) => x[0]", good: "export const f = (x: ReadonlyArray<string>) => x.at(0)" },
  { name: "cast", places: domain, bad: "export const f = (x: unknown) => x as string", good: "export const f = (x: string) => x" },
  { name: "nonnull", places: domain, bad: "export const f = (x: string | undefined) => x!", good: "export const f = (x: string | undefined) => x ?? ''" },
  { name: "async", places: domain, bad: "export const f = async () => 1", good: "export const f = () => 1" },
  { name: "json", places: domain, bad: "export const f = (x: string) => JSON.stringify(x)", good: "export const f = (x: string) => x" },
  { name: "effect", places: domain, bad: "const Effect = { runSync: () => 1 }\nexport const x = Effect.runSync()", good: "export const x = 1" },
  { name: "schema", places: domain, bad: "const Schema = { decodeSync: () => 1 }\nexport const x = Schema.decodeSync()", good: "export const x = 1" },
  { name: "literals", places: domain, bad: "const Schema = { Literals: (x: ReadonlyArray<string>) => x }\nexport const x = Schema.Literals(['a'])", good: "export const x = ['a']" },
  { name: "magic", places: domain, bad: "export const f = (x: number) => x + 41", good: "const offset = 41\nexport const f = (x: number) => x + offset" },
  { name: "strict", places: domain, bad: "export const f = (x: string) => x ?? ''", good: "export const f = (x: string) => x" },
  { name: "ts-comment", places: domain, bad: "// @ts-ignore\nexport const x = 1", good: "export const x = 1" },
  { name: "inline", places: domain, bad: "/* eslint-disable */\nexport const x = 1", good: "export const x = 1" },
  { name: "all-layers", places: all, bad: "for (;;) { break }\nexport const f = (x: unknown) => x as string\nthrow new Error('bad')", good: common },
  { name: "dot-tag", places: core, bad: tagged + 'export const f = (t: T) => t._tag === "A"', good: tagGood },
  { name: "nested-tag", places: core, bad: tagged + 'export const f = (t: T) => {\n switch (t._tag === "A") {\n case true: return true\n case false: return false\n }\n}', good: tagGood },
  { name: "optional-tag", places: core, bad: tagged + "export const f = (t: T | undefined) => t?._tag", good: "export const f = (t: string | undefined) => t ?? ''" },
  { name: "destructure-tag", places: core, bad: tagged + "export const f = ({ _tag }: T) => _tag", good: tagGood },
  { name: "bracket-tag", places: core, bad: tagged + 'export const f = (t: T) => t["_tag"]', good: tagGood },
  { name: "template-tag", places: core, bad: tagged + 'export const f = (t: T) => t[`_tag`]', good: tagGood },
  { name: "outer-tag", places: outer, bad: tagGood, good: common },
  {
    name: "outside-destructure-tag", places: outsideCore,
    bad: tagged + "export const f = ({ _tag }: T) => _tag",
    good: guardedTag,
  },
  {
    name: "outside-computed-destructure-tag", places: outsideCore,
    bad: tagged + 'export const f = ({ ["_tag"]: tag }: T) => tag',
    good: guardedTag,
  },
  {
    name: "outside-bracket-tag", places: outsideCore,
    bad: tagged + 'export const f = (t: T) => t["_tag"]',
    good: guardedTag,
  },
  {
    name: "outside-template-tag", places: outsideCore,
    bad: tagged + 'export const f = (t: T) => t[`_tag`]',
    good: guardedTag,
  },
  { name: "outer-length", places: outer, bad: "export const f = (s: string) => s.length", good: common },
  { name: "missing-case", places: switches, bad: 'export const f = (t: "A" | "B") => {\n switch (t) {\n case "A": return true\n }\n}', good: 'export const f = (t: "A" | "B") => {\n switch (t) {\n case "A": return true\n case "B": return false\n }\n}' },
  { name: "missing-default", places: switches, bad: 'export const f = (t: "A" | "B") => {\n switch (t) {\n case "A": return true\n default: return false\n }\n}', good: 'export const f = (t: "A" | "B") => {\n switch (t) {\n case "A": return true\n case "B": return false\n }\n}' },
  { name: "dynamic", places: [...sourcePair, "test/domain"], bad: 'export const f = (path: string) => import(path)', good: common },
  { name: "global", places: sourcePair, bad: "declare global { interface HodosFixture { readonly x: string } }\nexport {}", good: common },
  { name: "module", places: sourcePair, bad: "declare module './target.js' { interface HodosFixture { readonly x: string } }", good: common },
  { name: "namespace", places: sourcePair, bad: "namespace X { export type T = string }\nexport type T = X.T", good: "export type T = string" },
  { name: "ambient-function", places: sourcePair, bad: "export declare function f(): string", good: "export const f = () => ''" },
  { name: "ambient-class", places: sourcePair, bad: "export declare class X { readonly x: string }", good: common },
  { name: "ambient-enum", places: sourcePair, bad: "export declare enum X { A = 'A' }", good: "export type X = 'A'" },
  { name: "ambient-variable", places: sourcePair, bad: "export declare const x: string", good: "export const x = ''" },
  { name: "mixed-brand", places: sourcePair, bad: "export declare const brand: unique symbol, x: string", good: "export declare const brand: unique symbol" },
  ...restrictedGlobals.map(name => ({
    name: "global-" + name, places: core, bad: "export const x = " + name, good: common,
  })),
  { name: "random", places: core, bad: "export const x = Math.random()", good: common },
  { name: "random-bracket", places: core, bad: 'export const x = Math["random"]()', good: common },
  { name: "random-destructure", places: core, bad: "export const { random } = Math", good: common },
  { name: "random-template", places: core, bad: 'export const x = Math[`random`]()', good: common },
  { name: "random-alias", places: core, bad: "const m = Math\nexport const x = m.random()", good: common },
  { name: "random-sequence", places: core, bad: "export const x = (0, Math).random()", good: common },
  { name: "random-default", places: core, bad: "export const f = ({ random } = Math) => random()", good: common },
  { name: "random-reflect", places: core, bad: 'export const x = Reflect.get(Math, "random")', good: common },
  { name: "intl-constructor", places: core, bad: "export const x = new Intl.DateTimeFormat()", good: common },
  ...localeMembers.flatMap(name => [
    { name: name + "-dot", places: core, bad: `export const f = (s: string) => s.${name}(${localeArgs(name)})`, good: common },
    { name: name + "-bracket", places: core, bad: `export const f = (s: string) => s["${name}"](${localeArgs(name)})`, good: common },
    { name: name + "-template", places: core, bad: `export const f = (s: string) => s[\`${name}\`](${localeArgs(name)})`, good: common },
    { name: name + "-destructure", places: core, bad: localeDestructure(name), good: common },
  ]),
  { name: "inline-type", places: domain, bad: 'import { type T } from "./target.js"\nexport type U = T', good: 'import type { T } from "./target.js"\nexport type U = T' },
  { name: "floating", places: both, bad: "export const f = (p: AsyncValue) => { p.then(String) }", good: "export const f = (p: AsyncValue) => p.then(String)" },
  { name: "void", places: both, bad: "export const f = (p: AsyncValue) => { void p }", good: "export const f = (p: AsyncValue) => p" },
  { name: "test-throw-cast", places: ["test"], bad: "export const f = (x: unknown) => x as string\nthrow new Error('bad')", good: common },
]

const syntax = (line: number, message: string): Diagnostic => [line, "no-restricted-syntax", message, 2]
const typed = (line: number, rule: string, message: string): Diagnostic => [line, "@typescript-eslint/" + rule, message, 2]
const loop: Diagnostic[] = [
  syntax(1, "Use Array.map / filter / Effect.forEach, not for."),
  [1, "functional/no-loop-statements", "Unexpected loop, use map or reduce instead.", 2],
]
const cast = (line: number) => typed(line, "consistent-type-assertions", "Do not use any type assertions.")
const thrown = (line: number): Diagnostic[] => [
  syntax(line, "Use Effect.fail with a tagged error, not throw."),
  [line, "functional/no-throw-statements", "Unexpected throw, throwing exceptions is not functional.", 2],
]
const tag = (line: number) => syntax(line, "Read _tag only as the discriminant of a switch.")
const outsideTag = (place: string) => syntax(2,
  facadePlaces.includes(place)
    ? 'Do not read _tag; use a field guard such as "success" in result, '
      + 'Match.tag or a guard such as Schema.is.'
    : 'Do not read _tag; use a field guard such as "success" in result.')
const outsideTagDiagnostics = (place: string) => [outsideTag(place)]
const outsideBracketDiagnostics = (place: string) => [
  outsideTag(place),
  typed(2, "dot-notation", '["_tag"] is better written in dot notation.'),
]
const outsideTemplateDiagnostics = (place: string) => [
  outsideTag(place),
  typed(2, "dot-notation", '[`_tag`] is better written in dot notation.'),
]
const missing = typed(2, "switch-exhaustiveness-check", 'Switch is not exhaustive. Cases not matched: "B"')
const ambient = syntax(1, "Ambient declarations are forbidden.")
const ambientModule = syntax(1, "Ambient modules, global declarations and namespaces are forbidden.")
const ambientVariable = syntax(1, "Ambient variables are forbidden except unique symbol brands.")
const global = (line: number, name: string): Diagnostic => [line, "no-restricted-globals", `Unexpected use of '${name}'.`, 2]
const random = global(1, "Math")
const locale = (line: number, name: string): Diagnostic => [line, "no-restricted-properties", `'${name}' is restricted from being used.`, 2]
const unbound = typed(1, "unbound-method", "A method that is not declared with `this: void` may cause unintentional scoping of `this` when separated from its object.\nConsider using an arrow function or explicitly `.bind()`ing the method to avoid calling the method with an unintended `this` value. \nIf a function does not access `this`, it can be annotated with `this: void`.")
const floating = typed(1, "no-floating-promises", "Promises must be awaited, end with a call to .catch, or end with a call to .then with a rejection handler.")
type ExpectedDiagnostics = readonly Diagnostic[]
  | ((place: string) => readonly Diagnostic[])
const diagnosticsByName: Record<string, ExpectedDiagnostics> = {
  loop,
  let: [
    [1, "functional/no-let", "Unexpected let, use const instead.", 2],
    [1, "prefer-const", "'x' is never reassigned. Use 'const' instead.", 2],
  ],
  mutate: [[1, "functional/immutable-data", "Modifying an array is not allowed.", 2]],
  throw: thrown(1),
  try: [syntax(1, "Use Effect.try / Effect.catchTag, not try/catch.")],
  instanceof: [syntax(1, "Use Match.tag or Schema.is, not instanceof.")],
  index: [syntax(1, "Use Array.head (returns Option) instead of array[0].")],
  cast: [cast(1)],
  nonnull: [typed(1, "no-non-null-assertion", "Forbidden non-null assertion.")],
  async: [syntax(1, "No async function in core code."), typed(1, "require-await", "Async arrow function 'f' has no 'await' expression.")],
  json: [syntax(1, "JSON.parse and JSON.stringify throw; use Schema.fromJsonString.")],
  effect: [syntax(2, "Core code builds Effects; running them belongs to Program or the entrypoint. Use Effect.tryPromise, not Effect.promise.")],
  schema: [syntax(2, "Schema.decode and the Sync, Promise and asserts forms throw or reject or are v3 names; use decodeUnknownEffect / decodeUnknownResult / decodeUnknownOption.")],
  literals: [syntax(2, "Schema.Literals takes a named `as const` tuple, not inline literals; define a closed vocabulary once with Schema.Enum.")],
  magic: [typed(1, "no-magic-numbers", "No magic number: 41.")],
  strict: [typed(1, "no-unnecessary-condition", "Unnecessary conditional, expected left-hand side of `??` operator to be possibly null or undefined.")],
  "ts-comment": [typed(1, "ban-ts-comment", 'Use "@ts-expect-error" instead of "@ts-ignore", as "@ts-ignore" will do nothing if the following line is error-free.')],
  inline: [[1, null, "'/* eslint-disable */' has no effect because you have 'noInlineConfig' setting in your config.", 1]],
  "all-layers": [...loop, cast(2), ...thrown(3)],
  "dot-tag": [tag(2)],
  "nested-tag": [tag(3)],
  "optional-tag": [tag(2)],
  "destructure-tag": [tag(2)],
  "bracket-tag": [tag(2), typed(2, "dot-notation", '["_tag"] is better written in dot notation.')],
  "template-tag": [tag(2), typed(2, "dot-notation", '[`_tag`] is better written in dot notation.')],
  "outer-tag": [syntax(3, "Do not read _tag; use Match.tag or a guard such as Schema.is.")],
  "outside-destructure-tag": outsideTagDiagnostics,
  "outside-computed-destructure-tag": outsideTagDiagnostics,
  "outside-bracket-tag": outsideBracketDiagnostics,
  "outside-template-tag": outsideTemplateDiagnostics,
  "outer-length": [syntax(1, "Use Array.isReadonlyArrayEmpty / Array.isReadonlyArrayNonEmpty / Array.length.")],
  "missing-case": [missing],
  "missing-default": [missing],
  dynamic: [syntax(1, "Dynamic imports are forbidden.")],
  global: [ambientModule],
  module: [ambientModule],
  namespace: [ambientModule, typed(1, "no-namespace", "ES2015 module syntax is preferred over namespaces.")],
  "ambient-function": [ambient],
  "ambient-class": [ambient],
  "ambient-enum": [ambient],
  "ambient-variable": [ambientVariable],
  "mixed-brand": [ambientVariable],
  ...Object.fromEntries(restrictedGlobals.map(name => ["global-" + name, [global(1, name)]])),
  random: [random],
  "random-bracket": [random, typed(1, "dot-notation", '["random"] is better written in dot notation.')],
  "random-destructure": [random],
  "random-template": [random, typed(1, "dot-notation", '[`random`] is better written in dot notation.')],
  "random-alias": [random],
  "random-sequence": [random],
  "random-default": [unbound, random],
  "random-reflect": [global(1, "Reflect"), random],
  "intl-constructor": [global(1, "Intl")],
  ...Object.fromEntries(localeMembers.flatMap(name => [
    [name + "-dot", [locale(1, name)]],
    [name + "-bracket", [locale(1, name), typed(1, "dot-notation", `["${name}"] is better written in dot notation.`)]],
    [name + "-template", [locale(1, name), typed(1, "dot-notation", `[\`${name}\`] is better written in dot notation.`)]],
    [name + "-destructure", [locale(2, name)]],
  ])),
  "inline-type": [typed(1, "no-import-type-side-effects", "TypeScript will only remove the inline type specifiers which will leave behind a side effect import at runtime. Convert this to a top-level type qualifier to properly remove the entire import.")],
  floating: [floating],
  void: [floating],
  "test-throw-cast": [cast(1), ...thrown(2)],
}

const declaration = (lines: number) => "export const f = () => {\n" + "// padding\n".repeat(lines - 3) + "return 1\n}\n"
const fileLines = (lines: number) => "// padding\n".repeat(lines - 1) + "export {}\n"
const width = (columns: number) => "//" + "𝑥".repeat(columns - 2) + "\nexport {}"
// Independent decision conditions avoid indexing and magic numbers.
const decisions = (levels: number) => {
  const names = ["a", "b", "c", "d"].slice(0, levels)
  return `export const f = (${names.map(name => name + ": boolean").join(", ")}) => {\n`
    + names.map(name => `if (${name}) {\n`).join("") + "return true\n"
    + "}\n".repeat(levels) + "return false\n}"
}
const branches = (count: number) => {
  const names = Array.from({ length: count }, (_, index) => JSON.stringify(String.fromCharCode(65 + index)))
  return "type T =\n" + names.map(name => "  | " + name).join("\n")
    + "\nexport const f = (t: T) => {\n  switch (t) {\n"
    + names.map(name => `    case ${name}: return ${name}.toLowerCase()\n`).join("") + "  }\n}"
}
const bindings = (count: number) => {
  const names = Array.from({ length: count }, (_, index) => "x" + index)
  return "export const f = (s: string) => {\n"
    + names.map(name => `const ${name} = s.trim()\n`).join("")
    + "return [" + names.join(", ") + "]\n}"
}
rows.push(
  { name: "file-lines", places: both, bad: fileLines(251), good: fileLines(250) },
  { name: "width", places: both, bad: width(81), good: width(80) },
  { name: "declaration", places: domain, bad: declaration(31), good: declaration(30) },
  { name: "depth", places: domain, bad: decisions(4), good: decisions(3) },
  { name: "branches", places: domain, bad: branches(9), good: branches(8) },
  { name: "bindings", places: domain, bad: bindings(9), good: bindings(8) },
)
Object.assign(diagnosticsByName, {
  "file-lines": [[251, "max-lines", "File has too many lines (251). Maximum allowed is 250.", 2]],
  width: [[1, "limits/line-width", "Line has 81 characters; the limit is 80.", 2]],
  declaration: [[1, "limits/declaration-lines", "Top-level declaration 'f' has 31 lines; the budget is 30.", 2]],
  depth: [[1, "limits/decision-depth", "Top-level declaration 'f' has 4 levels of nested decisions; the budget is 3.", 2]],
  branches: [[11, "limits/branches", "Top-level declaration 'f' has 9 counting branches; the budget is 8.", 2]],
  bindings: [[1, "limits/local-bindings", "Top-level declaration 'f' has 9 local bindings; the budget is 8.", 2]],
})

const dependencyFree = [
  'declare const brand: unique symbol',
  'export type Brand = string & { readonly [brand]: true }',
  'export const f = (x: ReadonlyArray<string>) => x.map(s => s.length).join(",")',
  'export const g = (x: string | undefined) => x ?? ""',
  'export const isMissing = (x: string | undefined) => x === undefined',
  'export type U = import("../domain/target.js").T',
].join("\n")
const passing: Record<string, string> = {
  "src/domain/target.ts": "export type T = string",
  "fixture-types.d.ts": "type AsyncValue = Promise<string>",
  "src/domain/allowed.ts": dependencyFree,
  "src/features/allowed.ts": dependencyFree,
  "src/domain/overloads.ts": [
    "export function f(x: string): string",
    "export function f(x: number): number",
    "export function f(x: string | number) { return x }",
  ].join("\n"),
  "src/runtime/allowed.ts": "export const x = new Date()\nexport const y = new Map<string, string>()\nexport const z = Math.random()",
  ...Object.fromEntries(restrictedGlobals.map(name => [
    `src/runtime/global-${name}.ts`, `export const x = ${name}`,
  ])),
  "src/runtime/intl-constructor.ts": "export const x = new Intl.DateTimeFormat()",
  ...Object.fromEntries(localeMembers.flatMap(name => [
    [`src/runtime/${name}-dot.ts`, `export const f = (s: string) => s.${name}(${localeArgs(name)})`],
    [`src/runtime/${name}-destructure.ts`, localeDestructure(name)],
  ])),
  "test/allowed.ts": [
    "export const p = new Promise<string>(resolve => { resolve('a') })",
    "export const q = Promise.resolve('a')",
    "export type P = Promise<string>",
    "export default async function f() { return await q }",
    "export const g = async function () { return await q }",
    "export const h = async () => await q",
    "export const length = (s: string) => s.length",
  ].join("\n"),
  "test/long-declaration.ts": declaration(31),
}

test("lint profile fixtures and corrected twins", async context => {
  const files: Record<string, string> = { [facade]: "export {}", ...passing }
  const expected = new Map<string, readonly Diagnostic[]>()
  for (const row of rows) {
    for (const place of row.places) {
      const bad = `${place}/${row.name}-bad.ts`
      const good = `${place}/${row.name}-good.ts`
      files[bad] = row.bad
      files[good] = row.good
      const configured = diagnosticsByName[row.name]
      const diagnostics = typeof configured === "function"
        ? configured(place) : configured
      assert.ok(diagnostics?.length, row.name)
      expected.set(bad, diagnostics)
    }
  }
  const root = fixtureProject(context, files)
  const eslint = new ESLint({ cwd: root })
  const results = await eslint.lintFiles(["src/**/*.ts", "test/**/*.ts"])
  assert.deepEqual(results.map(result => relative(root, result.filePath)).sort(),
    Object.keys(files).filter(file => !file.endsWith(".d.ts")).sort())
  const discrepancies: Record<string, { actual: readonly Diagnostic[]; expected: readonly Diagnostic[] }> = {}
  for (const result of results) {
    const file = relative(root, result.filePath)
    const diagnostics = result.messages.map(message => [
      message.line, message.ruleId, message.message, message.severity,
    ] satisfies Diagnostic)
    const wanted = expected.get(file) ?? []
    if (JSON.stringify(diagnostics) !== JSON.stringify(wanted)) discrepancies[file] = { actual: diagnostics, expected: wanted }
  }
  assert.equal(Object.keys(discrepancies).length, 0, JSON.stringify(discrepancies, null, 2))
})

test("triple-slash parser inventory, including leading attributes", () => {
  for (const layer of sourcePair) {
    for (const [kind, target] of [["path", "./target.ts"], ["lib", "es2022"], ["types", "node"]] satisfies Array<[string, string]>) {
      for (const prefix of ["", 'preserve="true" ', 'resolution-mode="import" ']) {
        const path = layer + "/reference.ts"
        assert.deepEqual(inspectSyntax(path, `/// <reference ${prefix}${kind}="${target}" />\nexport {}`).findings,
          [{ rule: "triple-slash-" + kind, path, target }])
        assert.deepEqual(inspectSyntax(path, "export {}").findings, [])
      }
    }
  }
})

test("lint inventories and warnings fail closed", () => {
  const domainFile = "src/domain/example.ts"
  const expected = [facade, domainFile]
  assert.deepEqual(checkResults(expected, expected), [])
  assert.deepEqual(checkResults(expected, [facade]), ["missing result: " + domainFile])
  assert.deepEqual(checkResults(expected, [...expected, "extra.ts"]), ["extra or duplicate result: extra.ts"])
  assert.deepEqual(checkResults(expected, []), ["empty lint inventory or scan", "missing facade: " + facade, "missing result: " + facade, "missing result: " + domainFile])
  assert.deepEqual(checkResults([domainFile], [domainFile]), ["missing facade: " + facade])
  assert.deepEqual(checkLintResults([facade], [{ file: facade, messages: [{ severity: 1, line: 1, ruleId: null, message: "warning" }] }]),
    [facade + ":1 null (1): warning"])
})

test("configuration adjustments require exact matches", async () => {
  const config = await buildLintConfig(repository)
  assert.ok(config.length > 0)
  const tags = ["MemberExpression[property.name='_tag']", "MemberExpression[property.name='length']:not(CallExpression > .callee)"]
  const asyncSelectors = [
    "NewExpression[callee.name='Promise']", "MemberExpression[object.name='Promise']",
    "TSTypeReference[typeName.name='Promise']", "AwaitExpression",
    "FunctionDeclaration[async=true]", "FunctionExpression[async=true]", "ArrowFunctionExpression[async=true]",
  ]
  const synthetic = (nativeCount: number, baseSelectors: string[], testSelectors: string[]): Linter.Config[] => [
    ...Array.from({ length: nativeCount }, () => ({ rules: { "no-restricted-properties": "error" } } satisfies Linter.Config)),
    { files: ["**/*.ts"], rules: { "no-restricted-syntax": ["error", ...baseSelectors.map(selector => ({ selector, message: "fixture" }))] } },
    { files: ["test/**/*.ts"], rules: { "no-restricted-syntax": ["error", ...testSelectors.map(selector => ({ selector, message: "fixture" }))] } },
  ]
  assert.ok(adaptConfig(synthetic(1, tags, asyncSelectors), []).length)
  for (const count of [0, 2]) assert.throws(() => adaptConfig(synthetic(count, tags, asyncSelectors), []), /native properties object/)
  for (const selector of tags) {
    for (const changed of [tags.filter(item => item !== selector), [...tags, selector]]) {
      assert.throws(() => adaptConfig(synthetic(1, changed, asyncSelectors), []), error => error instanceof Error && error.message.includes(selector))
    }
  }
  for (const selector of asyncSelectors) {
    for (const changed of [asyncSelectors.filter(item => item !== selector), [...asyncSelectors, selector]]) {
      assert.throws(() => adaptConfig(synthetic(1, tags, changed), []), error => error instanceof Error && error.message.includes(selector))
    }
  }
})

test("direct and mutual recursion audit", context => {
  const root = fixtureProject(context, {
    "test/domain/example.ts": "export {}",
    "src/domain/direct.ts": "export const f = (): string => f()",
    "src/domain/mutual.ts": "export const f = (): string => g()\nconst g = (): string => f()",
  })
  const result = runAudit(root, repository)
  assert.equal(result.status, 1, JSON.stringify(result.report))
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.report.scanned, ["src/domain/direct.ts", "src/domain/mutual.ts", facade])
  assert.deepEqual(result.report.approved, [])
  assert.equal(result.report.approvalCount, 0)
  assert.ok("files" in result.report && Array.isArray(result.report.files))
  const findings = result.report.files.flatMap(file => file.diagnostics.map((diagnostic: { category: string }) => [file.file, diagnostic.category]))
  assert.deepEqual(findings, [
    ["src/domain/direct.ts", "unapproved-scc"],
    ["src/domain/mutual.ts", "unapproved-scc"],
  ])
  const corrected = fixtureProject(context, {
    "test/domain/example.ts": "export {}",
    "src/domain/direct.ts": "export const f = (): string => 'done'",
    "src/domain/mutual.ts": "export const f = (): string => g()\nconst g = (): string => 'done'",
  })
  const passed = runAudit(corrected, repository)
  assert.equal(passed.status, 0, JSON.stringify(passed.report))
  assert.deepEqual(passed.errors, [])
  assert.deepEqual(passed.report.approved, [])
  assert.deepEqual(passed.report.scanned, result.report.scanned)
})
