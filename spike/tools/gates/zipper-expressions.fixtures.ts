import type { Peer } from "./package.fixtures.ts";

/**
 * Expressions with the name `library` for an entry for zippers. They have a
 * value of every kind that the entry gives: each function, what each function
 * returns, and each failure.
 */
const setup = [
  'import { posix } from "hodos-path";',
  'import { integer, param } from "hodos-path/routes";',
  'import * as plain from "hodos-path/zipper";',
  'const name = posix.segment("a");',
  'const leaf = plain.tree("posix", 7);',
  'const files = plain.zipper(plain.tree("posix", 1, [[name, leaf]]));',
  'const user = param("id", integer);',
  "const site = plain.zipper(",
  '  plain.routeTree(1, [["users", plain.routeTree(2, [',
  "    [user, plain.routeTree(3)]])]]));",
];

/** The fields of a result: its value, and its failure. */
const fields = {
  effect: ["success", "failure"],
  "fp-ts": ["right", "left"],
  neverthrow: ["value", "error"],
  none: ["data", "error"],
} as const;

/** Calls of the functions that can refuse. For fp-ts the zipper comes last. */
const callsOf = (peer: Peer | undefined) => {
  const nameOf = (plain: string) =>
    peer === undefined
      ? "safe" + plain.charAt(0).toUpperCase() + plain.slice(1)
      : plain;
  const call = (plain: string, focused: string, input: string) =>
    peer === "fp-ts"
      ? `library.${nameOf(plain)}(${input})(${focused})`
      : `library.${nameOf(plain)}(${focused}, ${input})`;
  const only = (plain: string, focused: string) =>
    `library.${nameOf(plain)}(${focused})`;
  return [
    call("down", "files", "name"),
    call("down", "site", '"users"'),
    call("down", "site", "user"),
    call("follow", "files", "posix.file(name)"),
    call("insert", "files", "name, leaf"),
    call("rename", "files", "name"),
    only("up", "files"),
    only("remove", "files"),
    only("routeTo", "site"),
    `library.${nameOf("tree")}("posix", 1, [[name, leaf]])`,
    `library.${nameOf("routeTree")}(1)`,
  ];
};

/** What every entry gives in the same form. */
const sharedValues = [
  "library.zipper(leaf)",
  "library.children(files)",
  "library.children(site)",
  "library.segments(files)",
  "library.focus(site)",
  "library.root(files)",
];

/** The body of a program that exports what an entry for zippers gives. */
export const zipperProgram = (
  peer: Peer | undefined,
  names: ReadonlyArray<string>,
) => {
  const [value, failure] = fields[peer ?? "none"];
  const calls = callsOf(peer);
  const reading = (field: string) =>
    calls.map(
      call =>
        `(() => { const result = ${call}; `
        + `return "${field}" in result ? result.${field} : undefined; })()`,
    );
  const expressions = [
    ...names.map(name => "library." + name),
    ...sharedValues,
    ...calls,
    ...reading(value),
    ...reading(failure),
  ];
  const line = (expression: string, index: number) =>
    `export const value${String(index)} = ${expression};`;
  const folder = peer === undefined ? "" : peer + "/";
  return [
    `import * as library from "hodos-path/${folder}zipper";`,
    ...setup,
    ...expressions.map(line),
  ];
};
