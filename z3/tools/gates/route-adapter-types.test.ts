import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import { compileText, projectConfig } from "./compiler-fixture.ts";
import { repository } from "./lint-fixtures.ts";

const file = "test/facade/virtual.ts";
const project = "test/tsconfig.json";
const source = "../../src/facade/";

const modes = [true, false].map(exactOptionalPropertyTypes => ({
  exactOptionalPropertyTypes,
}));

/** How a program with each library writes a pipe, a result and a call. */
const libraries = {
  effect: {
    imports: ['import { pipe, Result } from "effect";'],
    answer: "Result.Result<A, F>",
    call: (name: string, input: string) => `${name}(page, ${input})`,
  },
  "fp-ts": {
    imports: [
      'import { pipe } from "fp-ts/lib/function.js";',
      'import * as E from "fp-ts/lib/Either.js";',
    ],
    answer: "E.Either<F, A>",
    call: (name: string, input: string) => `${name}(page)(${input})`,
  },
  neverthrow: {
    // neverthrow has no pipe of its own. A program without one can use that of
    // another library, and the methods of a result do the rest.
    imports: [
      'import { pipe } from "fp-ts/lib/function.js";',
      'import type { Result } from "neverthrow";',
    ],
    answer: "Result<A, F>",
    call: (name: string, input: string) => `${name}(page, ${input})`,
  },
};
type Library = keyof typeof libraries;
const names = ["effect", "fp-ts", "neverthrow"] as const;

const preludeOf = (library: Library) => [
  ...libraries[library].imports,
  "import { append, conversionFaults, describeFailure, integer, list, oneOf,",
  "  optional, param, parse, parseLenient, pattern, render, renderUrl, route,",
  "  text, transform, withTrailingSlash }",
  `  from "${source}${library}/routes/index.ts";`,
  `import type * as Routes from "${source}${library}/routes/index.ts";`,
  `import type * as Main from "${source}routes/index.ts";`,
  'import type { Exact } from "../../tools/gates/exact.ts";',
  `type Answer<A, F> = ${libraries[library].answer};`,
  "declare const name: string;",
  'const page = route(["u", param("id", integer)],',
  "  { page: optional(integer) });",
  "type Page = typeof page;",
  'type UserId = number & { readonly brand: "UserId" };',
  "declare const UserId: (id: number) => UserId;",
];

const exactly = (actual: string, expected: string) =>
  `true satisfies Exact<${actual}, ${expected}>;`;

const rightFor = (library: Library) => {
  const { call } = libraries[library];
  return [
    `const read = ${call("parse", "name")};`,
    exactly(
      "typeof read",
      "Answer<Routes.RouteValues<Page>, Routes.UnreadableRoute>",
    ),
    `const found = ${call("parseLenient", "name")};`,
    exactly(
      "typeof found",
      "Answer<Routes.LenientRouteValues<Page>, Routes.UnreadableRoute>",
    ),
    `const url = ${call("render", "{ path: { id: 7 } }")};`,
    exactly("typeof url", "Answer<string, Routes.UnwritableRoute>"),
    `const exact = ${call("renderUrl", "{ path: { id: 7 }, query: {} }")};`,
    exactly(
      "typeof exact",
      "Answer<Routes.RouteUrl<Page>, Routes.UnwritableRoute>",
    ),
    exactly(
      "Routes.RouteUrl<Page>",
      "`/u/${number}` | `/u/${number}?${string}`",
    ),
    // The functions for a pipe infer with the pipe of the library.
    "const userId = pipe(integer, transform({",
    "  read: id => id > 0",
    "    ? { success: true, data: UserId(id) }",
    '    : { success: false, error: "a positive whole number" },',
    "  write: id => id,",
    "}));",
    exactly("typeof userId", "Routes.Conversion<UserId, `${number}`>"),
    'const own = route(["u", param("id", userId)]);',
    'const joined = pipe(own, append(route(["edit"], { q: text })));',
    'const piped: "/u/:id/edit" = pattern(joined);',
    'const ended = pipe(route(["n"]), append(own), withTrailingSlash);',
    'const slash: "/n/u/:id/" = pattern(ended);',
    'describeFailure({ code: "NoCommonPattern" });',
    'describeFailure({ code: "NotARoute" });',
  ];
};

const failuresOf = {
  effect: [
    "const mapped = pipe(read, Result.map(({ path }) => path.id));",
    exactly("typeof mapped", "Answer<number, Routes.UnreadableRoute>"),
    "if (Result.isFailure(read)) describeFailure(read.failure);",
    "if (Result.isFailure(url)) describeFailure(url.failure);",
  ],
  "fp-ts": [
    "const mapped = pipe(name, parse(page), E.map(({ path }) => path.id));",
    exactly("typeof mapped", "Answer<number, Routes.UnreadableRoute>"),
    "if (E.isLeft(read)) describeFailure(read.left);",
    "const log = pipe(name, parse(page), E.mapLeft(describeFailure));",
    exactly("typeof log", "Answer<Routes.RouteValues<Page>, string>"),
    "const again = pipe(name, parse(page), E.flatMap(render(page)));",
    "pipe({ path: { id: 7 } }, render(page));",
    // The values keep their literal types in a pipe.
    'const tab = route([param("tab", oneOf("edit", "view"))]);',
    'pipe({ path: { tab: "edit" } }, render(tab));',
  ],
  neverthrow: [
    "const mapped = read.map(({ path }) => path.id);",
    exactly("typeof mapped", "Answer<number, Routes.UnreadableRoute>"),
    "if (read.isErr()) describeFailure(read.error);",
    "const log = url.mapErr(describeFailure);",
    exactly("typeof log", "Answer<string, string>"),
  ],
};

for (const library of names) {
  await test(`${library} gives the exact types of its results`, () => {
    const lines = [
      ...preludeOf(library),
      ...rightFor(library),
      ...failuresOf[library],
    ];
    for (const mode of modes)
      assert.deepEqual(compileText(lines.join("\n"), file, project, mode), []);
  });
}

/** Uses that no program may compile. Each is one line. */
const wrongFor = (library: Library) => {
  const { call } = libraries[library];
  const failure = library === "neverthrow" ? "_tag" : "code";
  const own = library === "neverthrow" ? "code" : "_tag";
  return [
    `${call("parse", "7")};`,
    `${call("render", "{}")};`,
    `${call("render", '{ path: { id: "7" } }')};`,
    `${call("render", "{ path: { id: 7 }, query: { pgae: 1 } }")};`,
    `${call("renderUrl", "{ path: {} }")};`,
    `${call("parse", "name").replace("page", '["u"]')};`,
    `const other: Answer<"/u", Routes.UnwritableRoute> =`
      + ` ${call("renderUrl", "{ path: { id: 7 } }")};`,
    'route([".."]);',
    "append(page, page);",
    'param("a", list(text));',
    `describeFailure({ ${failure}: "NotText" });`,
    `describeFailure({ ${own}: "Other" });`,
    `describeFailure({ ${own}: "NoMatch" });`,
    ...(library === "fp-ts"
      ? [
          "pipe({ path: { id: 7 }, query: { pgae: 1 } }, render(page));",
          "pipe(7, parse(page));",
        ]
      : []),
  ];
};

for (const library of names) {
  await test(`${library} refuses each wrong use on its own line`, () => {
    const start = preludeOf(library);
    const wrong = wrongFor(library);
    const expected = wrong.map((_, index) => start.length + 1 + index);
    for (const mode of modes) {
      const code = [...start, ...wrong].join("\n");
      const found = compileText(code, file, project, mode);
      assert.deepEqual([...new Set(found.map(({ line }) => line))], expected);
    }
  });
}

/** The same failure with `_tag` for `code`, written apart from the library. */
const tagged = [
  "type Tagged<Failure> = {",
  '  readonly [Key in keyof Failure as Key extends "code" ? "_tag" : Key]:',
  '    Key extends "reason" ? Tagged<Failure[Key]>',
  '    : Key extends "failures" ? TaggedList<Failure[Key]> : Failure[Key];',
  "};",
  "type TaggedList<List> = List extends readonly [infer Item, ...unknown[]]",
  "  ? readonly [Tagged<Item>, ...ReadonlyArray<Tagged<Item>>] : never;",
];
const resultFailures = [
  "UnreadableParameter",
  "UnreadableRoute",
  "UnwritableParameter",
  "UnwritableRoute",
];
const parts = ['InvalidPath<"url">', 'InvalidSegment<"url">', "NotARoute"];
const descriptionFailures = [
  "InvalidRoute",
  "NoCommonPattern",
  "ListRefusal",
  "NotAFunction",
];

for (const library of names) {
  await test(`${library} has the failure types of its own form`, () => {
    const isCoded = library === "neverthrow";
    const lines = [
      ...preludeOf(library),
      ...tagged,
      ...[...resultFailures, ...parts].map(type =>
        exactly(
          "Routes." + type,
          isCoded ? "Main." + type : `Tagged<Main.${type}>`,
        ),
      ),
      ...descriptionFailures.map(type =>
        exactly("Routes." + type, "Main." + type),
      ),
      exactly(
        "Routes.RouteFailure",
        isCoded
          ? "Main.RouteFailure"
          : "Routes.UnreadableRoute | Routes.UnwritableRoute"
              + " | Main.InvalidRoute | Main.NoCommonPattern"
              + " | Main.ListRefusal | Main.NotAFunction | Main.NotARoute",
      ),
    ];
    assert.deepEqual(compileText(lines.join("\n"), file), []);
  });
}

/** The names of the types and the values that an entry exports. */
const exportsOf = (path: string) => {
  const filename = join(repository, "src/facade", path, "index.ts");
  const { options } = projectConfig("test/tsconfig.json");
  const program = ts.createProgram([filename], options);
  const parsed = program.getSourceFile(filename);
  assert.ok(parsed !== undefined);
  const checker = program.getTypeChecker();
  const module = checker.getSymbolAtLocation(parsed);
  assert.ok(module !== undefined);
  return checker.getExportsOfModule(module).map(symbol => symbol.getName());
};

await test("each entry exports the names of the main entry", () => {
  const plainName = (name: string) =>
    name.replace(/^safe(.)/u, (_, first: string) => first.toLowerCase());
  const main = exportsOf("routes").filter(name => name !== "SafeResult");
  const expected = [...new Set(main.map(plainName))].sort();
  assert.ok(expected.length > 60);
  for (const library of names)
    assert.deepEqual(exportsOf(library + "/routes").sort(), expected);
});
