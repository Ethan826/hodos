import type { Row } from "./lint-places.fixtures.ts";
import {
  all,
  common,
  core,
  domain,
  guardedTag,
  outer,
  outsideCore,
  tagGood,
  tagged,
} from "./lint-places.fixtures.ts";

/** Breaches of the rules on syntax and tags. */
export const syntaxRows: ReadonlyArray<Row> = [
  {
    name: "curried-call",
    places: [...all, "src/facade/fp-ts", "src/facade/neverthrow"],
    bad: "const f = () => () => 1\nexport const x = f()()",
    good: "const f = () => () => 1\nconst g = f()\nexport const x = g()",
  },
  { name: "loop", places: domain, bad: "for (;;) { break }", good: common },
  {
    name: "let",
    places: domain,
    bad: "let x = 1\nexport { x }",
    good: "export const x = 1",
  },
  {
    name: "mutate",
    places: domain,
    bad: "export const f = (x: Array<string>) => x.push('a')",
    good: "export const f = (x: ReadonlyArray<string>) => [...x, 'a']",
  },
  {
    name: "throw",
    places: domain,
    bad: "throw new Error('bad')",
    good: common,
  },
  {
    name: "try",
    places: domain,
    bad: "try { String(1) } finally { String(0) }",
    good: common,
  },
  {
    name: "instanceof",
    places: domain,
    bad: "export const f = (x: unknown) => x instanceof Error",
    good: "export const f = (x: unknown) => typeof x === 'string'",
  },
  {
    name: "index",
    places: domain,
    bad: "export const f = (x: ReadonlyArray<string>) => x[0]",
    good: "export const f = (x: ReadonlyArray<string>) => x.at(0)",
  },
  {
    name: "cast",
    places: domain,
    bad: "export const f = (x: unknown) => x as string",
    good: "export const f = (x: string) => x",
  },
  {
    name: "nonnull",
    places: domain,
    bad: "export const f = (x: string | undefined) => x!",
    good: "export const f = (x: string | undefined) => x ?? ''",
  },
  {
    name: "async",
    places: domain,
    bad: "export const f = async () => 1",
    good: "export const f = () => 1",
  },
  {
    name: "json",
    places: domain,
    bad: "export const f = (x: string) => JSON.stringify(x)",
    good: "export const f = (x: string) => x",
  },
  {
    name: "effect",
    places: domain,
    bad:
      "const Effect = { runSync: () => 1 }\nexport const x = "
      + "Effect.runSync()",
    good: "export const x = 1",
  },
  {
    name: "schema",
    places: domain,
    bad:
      "const Schema = { decodeSync: () => 1 }\nexport const x = "
      + "Schema.decodeSync()",
    good: "export const x = 1",
  },
  {
    name: "literals",
    places: domain,
    bad:
      "const Schema = { Literals: (x: ReadonlyArray<string>) => x }\n"
      + "export const x = Schema.Literals(['a'])",
    good: "export const x = ['a']",
  },
  {
    name: "magic",
    places: domain,
    bad: "export const f = (x: number) => x + 41",
    good: "const offset = 41\nexport const f = (x: number) => x + offset",
  },
  {
    name: "strict",
    places: domain,
    bad: "export const f = (x: string) => x ?? ''",
    good: "export const f = (x: string) => x",
  },
  {
    name: "ts-comment",
    places: domain,
    bad: "// @ts-ignore\nexport const x = 1",
    good: "export const x = 1",
  },
  {
    name: "inline",
    places: domain,
    bad: "/* eslint-disable */\nexport const x = 1",
    good: "export const x = 1",
  },
  {
    name: "all-layers",
    places: all,
    bad:
      "for (;;) { break }\nexport const f = (x: unknown) => x as "
      + "string\nthrow new Error('bad')",
    good: common,
  },
  {
    name: "dot-tag",
    places: core,
    bad: tagged + 'export const f = (t: T) => t._tag === "A"',
    good: tagGood,
  },
  {
    name: "nested-tag",
    places: core,
    bad:
      tagged
      + ('export const f = (t: T) => {\n switch (t._tag === "A") {\n '
        + "case true: return true\n case false: return false\n }\n}"),
    good: tagGood,
  },
  {
    name: "optional-tag",
    places: core,
    bad: tagged + "export const f = (t: T | undefined) => t?._tag",
    good: "export const f = (t: string | undefined) => t ?? ''",
  },
  {
    name: "destructure-tag",
    places: core,
    bad: tagged + "export const f = ({ _tag }: T) => _tag",
    good: tagGood,
  },
  {
    name: "bracket-tag",
    places: core,
    bad: tagged + 'export const f = (t: T) => t["_tag"]',
    good: tagGood,
  },
  {
    name: "template-tag",
    places: core,
    bad: tagged + "export const f = (t: T) => t[`_tag`]",
    good: tagGood,
  },
  {
    name: "variable-tag",
    places: core,
    bad:
      tagged + 'const _tag = "_tag"\nexport const f = ({ [_tag]: x }: T) => x',
    good: tagGood,
  },
  { name: "outer-tag", places: outer, bad: tagGood, good: common },
  {
    name: "outside-destructure-tag",
    places: outsideCore,
    bad: tagged + "export const f = ({ _tag }: T) => _tag",
    good: guardedTag,
  },
  {
    name: "outside-computed-destructure-tag",
    places: outsideCore,
    bad: tagged + 'export const f = ({ ["_tag"]: tag }: T) => tag',
    good: guardedTag,
  },
  {
    name: "outside-bracket-tag",
    places: outsideCore,
    bad: tagged + 'export const f = (t: T) => t["_tag"]',
    good: guardedTag,
  },
  {
    name: "outside-template-tag",
    places: outsideCore,
    bad: tagged + "export const f = (t: T) => t[`_tag`]",
    good: guardedTag,
  },
  {
    name: "outer-length",
    places: outer,
    bad: "export const f = (s: string) => s.length",
    good: common,
  },
];
