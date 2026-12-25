import assert from "node:assert/strict";
import { pathFromRoot } from "./system-path.ts";
import { test } from "node:test";
import { ESLint } from "eslint";
import { diagnosticsByName } from "./lint-diagnostics.fixtures.ts";
import { facade, fixtureProject } from "./lint-fixtures.ts";
import {
  declaration,
  limitDiagnostics,
  limitRows,
} from "./lint-limits.fixtures.ts";
import type { Diagnostic } from "./lint-places.fixtures.ts";
import {
  localeArgs,
  localeDestructure,
  localeMembers,
  restrictedGlobals,
} from "./lint-places.fixtures.ts";
import { platformRows } from "./lint-platform-rows.fixtures.ts";
import { syntaxRows } from "./lint-syntax-rows.fixtures.ts";

const dependencyFree = [
  "declare const brand: unique symbol",
  "export type Brand = string & { readonly [brand]: true }",
  "export const f = (x: ReadonlyArray<string>) => x.map(s => "
    + 's.length).join(",")',
  'export const g = (x: string | undefined) => x ?? ""',
  "export const isMissing = (x: string | undefined) => x === undefined",
  'export type U = import("../domain/target.js").T',
].join("\n");
const passing: Record<string, string> = {
  "src/facade/effect/curried-call.ts":
    "const f = () => () => 1\nexport const x = f()()",
  "src/domain/target.ts": "export type T = string",
  // The compiler library of this project does not declare Float16Array yet.
  "fixture-types.d.ts":
    "type AsyncValue = Promise<string>\n"
    + "declare const Float16Array: unknown",
  "src/domain/allowed.ts": dependencyFree,
  "src/features/allowed.ts": dependencyFree,
  "src/domain/overloads.ts": [
    "export function f(x: string): string",
    "export function f(x: number): number",
    "export function f(x: string | number) { return x }",
  ].join("\n"),
  "src/runtime/allowed.ts":
    "export const x = new Date()\nexport const y = new Map<string, "
    + "string>()\nexport const z = Math.random()",
  ...Object.fromEntries(
    restrictedGlobals.map(name => [
      `src/runtime/global-${name}.ts`,
      `export const x = ${name}`,
    ]),
  ),
  "src/runtime/intl-constructor.ts":
    "export const x = new Intl.DateTimeFormat()",
  ...Object.fromEntries(
    localeMembers.flatMap(name => [
      [
        `src/runtime/${name}-dot.ts`,
        `export const f = (s: string) => s.${name}(${localeArgs(name)})`,
      ],
      [`src/runtime/${name}-destructure.ts`, localeDestructure(name)],
    ]),
  ),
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
};

await test("lint profile fixtures and corrected twins", async context => {
  const files: Record<string, string> = { [facade]: "export {}", ...passing };
  const expected = new Map<string, ReadonlyArray<Diagnostic>>();
  const allDiagnostics = { ...diagnosticsByName, ...limitDiagnostics };
  for (const row of [...syntaxRows, ...platformRows, ...limitRows]) {
    for (const place of row.places) {
      const bad = `${place}/${row.name}-bad.ts`;
      const good = `${place}/${row.name}-good.ts`;
      files[bad] = row.bad;
      files[good] = row.good;
      const configured = allDiagnostics[row.name];
      const diagnostics =
        typeof configured === "function" ? configured(place) : configured;
      assert.ok(diagnostics?.length, row.name);
      expected.set(bad, diagnostics);
    }
  }
  const root = fixtureProject(context, files);
  const eslint = new ESLint({ cwd: root });
  const results = await eslint.lintFiles(["src/**/*.ts", "test/**/*.ts"]);
  assert.deepEqual(
    results.map(result => pathFromRoot(root, result.filePath)).sort(),
    Object.keys(files)
      .filter(file => !file.endsWith(".d.ts"))
      .sort(),
  );
  const discrepancies: Record<
    string,
    { actual: ReadonlyArray<Diagnostic>; expected: ReadonlyArray<Diagnostic> }
  > = {};
  for (const result of results) {
    const file = pathFromRoot(root, result.filePath);
    const diagnostics = result.messages.map(
      message =>
        [
          message.line,
          message.ruleId,
          message.message,
          message.severity,
        ] satisfies Diagnostic,
    );
    const wanted = expected.get(file) ?? [];
    if (JSON.stringify(diagnostics) !== JSON.stringify(wanted))
      discrepancies[file] = { actual: diagnostics, expected: wanted };
  }
  assert.equal(
    Object.keys(discrepancies).length,
    0,
    JSON.stringify(discrepancies, null, 2),
  );
});
