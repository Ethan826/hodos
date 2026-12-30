import type { Peer } from "./package.fixtures.ts";

/**
 * Expressions with the name `library` for the entry `hodos-path/routes`. They
 * have a value of every kind that the entry gives: each function, a route in
 * each form, what each function returns, and each failure with its parts.
 */
const setup = [
  'const user = library.route(["users", library.param("id", library.integer)],'
    + " { page: library.optional(library.integer),"
    + " tag: library.optional(library.list(library.text)) });",
  'const names: ReadonlyArray<string> = ["a"];',
];

const failureOf = (call: string) =>
  `(() => { const result = ${call}; `
  + "return result.success ? undefined : result.error; })()";

const dataOf = (call: string) =>
  `(() => { const result = ${call}; `
  + "return result.success ? result.data : undefined; })()";

const partOf = (failure: string, part: string) =>
  `(() => { const failure = ${failure}; return failure !== undefined `
  + `&& "${part}" in failure ? failure.${part} : undefined; })()`;

/** Calls that return data or a failure. */
const safeCalls = [
  'library.safeRoute(["a", library.param("b", library.text)])',
  "library.safeRoute(names)",
  "library.safeAppend(user, library.route([]))",
  "library.safePattern(user)",
  'library.safeParse(user, "/users/7")',
  'library.safeParseLenient(user, "/users/7")',
  "library.safeRender(user, { path: { id: 7 } })",
  "library.safeRenderUrl(user, { path: { id: 7 } })",
];

const routes = [
  "user",
  "library.withTrailingSlash(user)",
  "library.withoutQuery(user)",
  "library.withoutQuery(library.withTrailingSlash(user))",
  "library.append(user, library.withTrailingSlash(library.route([])))",
  "library.append(user)",
];

/** What every entry gives in the same form. */
const sharedValues = [
  'library.param("a", library.oneOf("x", "y"))',
  "library.optional(library.list(library.instant))",
  "library.oneOf(10, 25)",
  "library.oneOf(true)",
  "library.list(library.pair(library.integer, library.text))",
  "library.transform({ read: (id: number) => ({ success: true, data: { id } })"
    + " as const, write: (user: { id: number }) => user.id })(library.integer)",
  "library.conversion({ read: (text: string) => ({ success: true, data: text })"
    + " as const, write: (value: string) => value })",
  "library.conversionFaults(library.list(library.number), [[1]])",
  "library.parts(user)",
  "library.pattern(user)",
];

const values = [
  ...sharedValues,
  'library.parse(user, "/users/7")',
  'library.parseLenient(user, "/users/7")',
  'library.describeFailure({ code: "NotText" })',
];

/** The body of a program that exports what the entry gives. */
export const routeProgram = (names: ReadonlyArray<string>) => {
  const member = (name: string) => "library." + name;
  const failures = safeCalls.map(failureOf);
  const inside = (failure: string) =>
    ["reason", "failures"].map(part => partOf(failure, part));
  const expressions = [
    ...names.map(member),
    ...routes,
    "library.safeAppend(user)",
    ...values,
    ...safeCalls,
    ...safeCalls.map(dataOf),
    ...failures,
    ...failures.flatMap(inside),
  ];
  const line = (expression: string, index: number) =>
    `export const value${String(index)} = ${expression};`;
  return [
    'import * as library from "hodos-path/routes";',
    ...setup,
    ...expressions.map(line),
  ];
};

/** The fields of a result of each library: its value, and its failure. */
const fields = {
  effect: ["success", "failure"],
  "fp-ts": ["right", "left"],
  neverthrow: ["value", "error"],
} as const satisfies Record<Peer, readonly [value: string, failure: string]>;

/** The calls of an adapter that give a result. For fp-ts the URL comes last. */
const adapterCalls = (peer: Peer) => {
  const call = (name: string, input: string) =>
    peer === "fp-ts"
      ? `library.${name}(user)(${input})`
      : `library.${name}(user, ${input})`;
  return [
    call("parse", '"/users/7"'),
    call("parseLenient", '"/users/7"'),
    call("render", "{ path: { id: 7 } }"),
    call("renderUrl", "{ path: { id: 7 } }"),
  ];
};

/** The body of a program that exports what the entry for a library gives. */
export const routeAdapterProgram = (
  peer: Peer,
  names: ReadonlyArray<string>,
) => {
  const calls = adapterCalls(peer);
  const [value, failure] = fields[peer];
  const reading = (field: string) =>
    calls.map(
      call =>
        `(() => { const result = ${call}; `
        + `return "${field}" in result ? result.${field} : undefined; })()`,
    );
  const failures = reading(failure);
  const expressions = [
    ...names.map(name => "library." + name),
    ...routes,
    ...sharedValues,
    ...calls,
    ...reading(value),
    ...failures,
    ...failures.flatMap(one =>
      ["reason", "failures"].map(part => partOf(one, part)),
    ),
  ];
  const line = (expression: string, index: number) =>
    `export const value${String(index)} = ${expression};`;
  return [
    `import * as library from "hodos-path/${peer}/routes";`,
    ...setup,
    ...expressions.map(line),
  ];
};
