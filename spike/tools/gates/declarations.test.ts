import assert from "node:assert/strict";
import { realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import * as forEffect from "../../src/facade/effect/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/index.ts";
import * as hodos from "../../src/facade/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/index.ts";
import * as effectRoutes from "../../src/facade/effect/routes/index.ts";
import * as fpTsRoutes from "../../src/facade/fp-ts/routes/index.ts";
import * as neverthrowRoutes from "../../src/facade/neverthrow/routes/index.ts";
import * as routes from "../../src/facade/routes/index.ts";
import * as effectZippers from "../../src/facade/effect/zipper/index.ts";
import * as fpTsZippers from "../../src/facade/fp-ts/zipper/index.ts";
import * as neverZippers from "../../src/facade/neverthrow/zipper/index.ts";
import * as zippers from "../../src/facade/zipper/index.ts";
import {
  addPeer,
  install,
  pack,
  peers,
  stagePackage,
} from "./package.fixtures.ts";
import { repository } from "./lint-fixtures.ts";
import {
  routeAdapterProgram,
  routeProgram,
} from "./route-expressions.fixtures.ts";
import { slashPath } from "./system-path.ts";
import { zipperProgram } from "./zipper-expressions.fixtures.ts";

/** The first characters of the name of a function that reads a path. */
const pathReader = /^(safe)?[Pp]arse/;
/** The names of the functions that read one text. */
const textReader = /^(safe)?([Ss]egment|[Uu]ploadSegment|[Ee]xtension)$/;

/** Each entry, the library it needs, and its names for a result's fields. */
const entries = [
  { entry: "hodos-path", module: hodos, value: "data", failure: "error" },
  {
    entry: "hodos-path/effect",
    peer: "effect",
    module: forEffect,
    value: "success",
    failure: "failure",
  },
  {
    entry: "hodos-path/fp-ts",
    peer: "fp-ts",
    module: forFpTs,
    value: "right",
    failure: "left",
  },
  {
    entry: "hodos-path/neverthrow",
    peer: "neverthrow",
    module: forNeverthrow,
    value: "value",
    failure: "error",
  },
];

type Entry = (typeof entries)[number];

const isGroup = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

/** A call of each function that reads text, or none for another function. */
const callsOf = (entry: string, group: string, name: string) => {
  const member = `library.${group}.${name}`;
  if (textReader.test(name)) return [member + '("a")'];
  if (name.endsWith("irectoryFrom")) return [member + '(["a"])'];
  if (/^(safe)?[Ss]hare$/.test(name)) return [member + '("a", "b")'];
  if (!pathReader.test(name)) return [];
  const ends = `"abs", "${group === "url" ? "noTrailingSlash" : "file"}"`;
  if (!entry.endsWith("fp-ts")) return [`${member}(${ends}, "/a")`];
  const read = `${member}(${ends})("/a")`;
  return [group === "native" ? read + "(library.PosixPathsProvider)" : read];
};

/** A result, its value, its failure, and the parts of the failure. */
const viewsOf = (entry: Entry) => (result: string) => {
  const reading = (field: string) =>
    `(() => { const result = ${result}; `
    + `return "${field}" in result ? result.${field} : undefined; })()`;
  const failure = reading(entry.failure);
  const having = (part: string, answer: string) =>
    `() => { const failure = ${failure}; return failure !== undefined `
    + `&& "${part}" in failure ? ${answer} : undefined; }`;
  return [
    `() => ${result}`,
    `() => ${reading(entry.value)}`,
    `() => ${failure}`,
    having("reason", "failure"),
    having("reason", "failure.reason"),
    having("index", "failure"),
  ];
};

/** Whether a call gives a path or a name, and throws instead of failing. */
const isThrowing = ({ module }: Entry, name: string) =>
  module === hodos && !name.startsWith("safe");

/** Every function of a group, and what each reader gives, as new exports. */
const exportsOf = (entry: Entry, [group, value]: [string, unknown]) => {
  if (!isGroup(value)) return ["library." + group];
  return Object.keys(value).flatMap(name => {
    const calls = callsOf(entry.entry, group, name);
    const views = isThrowing(entry, name)
      ? calls.map(call => "() => " + call)
      : calls.flatMap(viewsOf(entry));
    return [`library.${group}.${name}`, ...views];
  });
};

/**
 * A program that exports a function of the library without writing its type.
 * The compiler has to write that type into the program's declarations, and
 * fails if it needs a type that no entry exports. If only another adapter
 * exports the type, the compiler names that adapter, and the declarations
 * need a library that the program does not have.
 */
const programOf = (entry: Entry) => {
  const expressions = Object.entries(entry.module).flatMap(member =>
    exportsOf(entry, member),
  );
  const line = (expression: string, index: number) =>
    `export const value${String(index)} = ${expression};`;
  return [
    `import * as library from "${entry.entry}";`,
    ...expressions.map(line),
  ];
};

const compilerOptions: ts.CompilerOptions = {
  strict: true,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.NodeNext,
  moduleResolution: ts.ModuleResolutionKind.NodeNext,
  types: ["node"],
  typeRoots: [join(repository, "node_modules/@types")],
};

/** What the compiler reports, once for each different message. */
const messagesOf = (diagnostics: ReadonlyArray<ts.Diagnostic>) => {
  const messageOf = ({ messageText }: ts.Diagnostic) =>
    ts.flattenDiagnosticMessageText(messageText, "\n");
  return [...new Set(diagnostics.map(messageOf))];
};

const routeModules = {
  effect: effectRoutes,
  "fp-ts": fpTsRoutes,
  neverthrow: neverthrowRoutes,
};

const zipperModules = {
  effect: effectZippers,
  "fp-ts": fpTsZippers,
  neverthrow: neverZippers,
};

/** What an installed entry needs, and the program that uses it. */
const programs = [
  ...entries.map(entry => ({
    entry: entry.entry,
    peer: entry.peer,
    lines: programOf(entry),
  })),
  {
    entry: "hodos-path/routes",
    peer: undefined,
    lines: routeProgram(Object.keys(routes)),
  },
  ...peers.map(peer => ({
    entry: `hodos-path/${peer}/routes`,
    peer,
    lines: routeAdapterProgram(peer, Object.keys(routeModules[peer])),
  })),
  {
    entry: "hodos-path/zipper",
    peer: undefined,
    lines: zipperProgram(undefined, Object.keys(zippers)),
  },
  ...peers.map(peer => ({
    entry: `hodos-path/${peer}/zipper`,
    peer,
    lines: zipperProgram(peer, Object.keys(zipperModules[peer])),
  })),
];

await test("a program can export every function", async context => {
  const archive = pack(stagePackage(context));
  for (const { entry, peer, lines } of programs) {
    await context.test(entry, () => {
      // The compiler cannot name a type from a library that it finds under two
      // different paths. The temporary folder is behind a link on macOS, and
      // Windows can give a short name, such as RUNNER~1, for a part of it.
      // Only the native function expands a short name.
      const consumer = realpathSync.native(install(context, archive));
      if (peer !== undefined) addPeer(consumer, peer);
      assert.ok(lines.length > 40, "too few exports");
      const file = slashPath(join(consumer, "exports.ts"));
      writeFileSync(file, lines.join("\n") + "\n");
      const program = ts.createProgram([file], {
        ...compilerOptions,
        declaration: true,
        emitDeclarationOnly: true,
        // The second program checks the library's own files.
        skipLibCheck: true,
      });
      const { diagnostics } = program.emit();
      const reported = [...ts.getPreEmitDiagnostics(program), ...diagnostics];
      assert.deepEqual(messagesOf(reported), []);
      const declarations = ts.createProgram(
        [slashPath(join(consumer, "exports.d.ts"))],
        { ...compilerOptions, noEmit: true },
      );
      assert.deepEqual(messagesOf(ts.getPreEmitDiagnostics(declarations)), []);
    });
  }
});
