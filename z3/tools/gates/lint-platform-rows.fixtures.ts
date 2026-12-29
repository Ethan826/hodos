import type { Row } from "./lint-places.fixtures.ts";
import {
  both,
  common,
  core,
  domain,
  localeArgs,
  localeDestructure,
  localeMembers,
  restrictedGlobals,
  sourcePair,
  switches,
} from "./lint-places.fixtures.ts";

/** Breaches of the rules on cases, declarations, globals and promises. */
export const platformRows: ReadonlyArray<Row> = [
  {
    name: "missing-case",
    places: switches,
    bad:
      'export const f = (t: "A" | "B") => {\n switch (t) {\n case '
      + '"A": return true\n }\n}',
    good:
      'export const f = (t: "A" | "B") => {\n switch (t) {\n case '
      + '"A": return true\n case "B": return false\n }\n}',
  },
  {
    name: "missing-default",
    places: switches,
    bad:
      'export const f = (t: "A" | "B") => {\n switch (t) {\n case '
      + '"A": return true\n default: return false\n }\n}',
    good:
      'export const f = (t: "A" | "B") => {\n switch (t) {\n case '
      + '"A": return true\n case "B": return false\n }\n}',
  },
  {
    name: "dynamic",
    places: [...sourcePair, "test/domain"],
    bad: "export const f = (path: string) => import(path)",
    good: common,
  },
  {
    name: "global",
    places: sourcePair,
    bad:
      "declare global { interface HodosFixture { readonly x: string "
      + "} }\nexport {}",
    good: common,
  },
  {
    name: "module",
    places: sourcePair,
    bad:
      "declare module './target.js' { interface HodosFixture { "
      + "readonly x: string } }",
    good: common,
  },
  {
    name: "namespace",
    places: sourcePair,
    bad: "namespace X { export type T = string }\nexport type T = X.T",
    good: "export type T = string",
  },
  {
    name: "ambient-function",
    places: sourcePair,
    bad: "export declare function f(): string",
    good: "export const f = () => ''",
  },
  {
    name: "ambient-class",
    places: sourcePair,
    bad: "export declare class X { readonly x: string }",
    good: common,
  },
  {
    name: "ambient-enum",
    places: sourcePair,
    bad: "export declare enum X { A = 'A' }",
    good: "export type X = 'A'",
  },
  {
    name: "ambient-variable",
    places: sourcePair,
    bad: "export declare const x: string",
    good: "export const x = ''",
  },
  {
    name: "mixed-brand",
    places: sourcePair,
    bad: "export declare const brand: unique symbol, x: string",
    good: "export declare const brand: unique symbol",
  },
  ...restrictedGlobals.map(name => ({
    name: "global-" + name,
    places: core,
    bad: "export const x = " + name,
    good: common,
  })),
  {
    name: "random",
    places: core,
    bad: "export const x = Math.random()",
    good: common,
  },
  {
    name: "random-bracket",
    places: core,
    bad: 'export const x = Math["random"]()',
    good: common,
  },
  {
    name: "random-destructure",
    places: core,
    bad: "export const { random } = Math",
    good: common,
  },
  {
    name: "random-template",
    places: core,
    bad: "export const x = Math[`random`]()",
    good: common,
  },
  {
    name: "random-alias",
    places: core,
    bad: "const m = Math\nexport const x = m.random()",
    good: common,
  },
  {
    name: "random-sequence",
    places: core,
    bad: "export const x = (0, Math).random()",
    good: common,
  },
  {
    name: "random-default",
    places: core,
    bad: "export const f = ({ random } = Math) => random()",
    good: common,
  },
  {
    name: "random-reflect",
    places: core,
    bad: 'export const x = Reflect.get(Math, "random")',
    good: common,
  },
  {
    name: "intl-constructor",
    places: core,
    bad: "export const x = new Intl.DateTimeFormat()",
    good: common,
  },
  ...localeMembers.flatMap(name => [
    {
      name: name + "-dot",
      places: core,
      bad: `export const f = (s: string) => s.${name}(${localeArgs(name)})`,
      good: common,
    },
    {
      name: name + "-bracket",
      places: core,
      bad: `export const f = (s: string) => s["${name}"](${localeArgs(name)})`,
      good: common,
    },
    {
      name: name + "-template",
      places: core,
      bad:
        "export const f = (s: string) => "
        + `s[\`${name}\`](${localeArgs(name)})`,
      good: common,
    },
    {
      name: name + "-destructure",
      places: core,
      bad: localeDestructure(name),
      good: common,
    },
  ]),
  {
    name: "inline-type",
    places: domain,
    bad: 'import { type T } from "./target.js"\nexport type U = T',
    good: 'import type { T } from "./target.js"\nexport type U = T',
  },
  {
    name: "floating",
    places: both,
    bad: "export const f = (p: AsyncValue) => { p.then(String) }",
    good: "export const f = (p: AsyncValue) => p.then(String)",
  },
  {
    name: "void",
    places: both,
    bad: "export const f = (p: AsyncValue) => { void p }",
    good: "export const f = (p: AsyncValue) => p",
  },
  {
    name: "test-throw-cast",
    places: ["test"],
    bad: "export const f = (x: unknown) => x as string\nthrow new Error('bad')",
    good: common,
  },
];
