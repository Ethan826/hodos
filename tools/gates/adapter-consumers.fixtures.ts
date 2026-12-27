/** The start of a program with a route from the entry for one library. */
const routeOf = (peer: string) => [
  "import { integer, param, parse, render, route }",
  `  from "hodos-path/${peer}/routes"`,
  'const user = route(["users", param("id", integer)])',
];

/** Programs that use one adapter through its installed package entry. */
export const consumers = [
  {
    peer: "effect",
    entry: "effect",
    output: "/srv/effect",
    source: [
      'import { Effect } from "effect"',
      'import { Paths } from "hodos-path/effect"',
      "const program = Effect.gen(function* () {",
      "  const paths = yield* Paths",
      '  const read = paths.parse("abs", "file", "/srv/effect")',
      "  const path = yield* Effect.fromResult(read)",
      "  return yield* Effect.fromResult(paths.render(path))",
      "})",
      "const ready = Effect.provide(program, Paths.layerPosix)",
      "console.log(Effect.runSync(ready))",
    ].join("\n"),
  },
  {
    peer: "fp-ts",
    entry: "fp-ts",
    output: "C:\\srv\\fp-ts",
    source: [
      'import * as E from "fp-ts/lib/Either.js"',
      'import { native, Win32PathsProvider } from "hodos-path/fp-ts"',
      'const read = native.parse("abs", "file")',
      String.raw`const path = read("C:\\srv\\fp-ts")(Win32PathsProvider)`,
      "if (E.isLeft(path)) throw new Error(path.left._tag)",
      "const text = native.render(path.right)(Win32PathsProvider)",
      "if (E.isLeft(text)) throw new Error(text.left._tag)",
      "console.log(text.right)",
    ].join("\n"),
  },
  {
    peer: "neverthrow",
    entry: "neverthrow",
    output: "/srv/neverthrow",
    source: [
      'import { posixPaths } from "hodos-path/neverthrow"',
      'const parsed = posixPaths.parse("abs", "file", "/srv/neverthrow")',
      "const text = parsed.andThen(posixPaths.render)",
      "if (text.isErr()) throw new Error(text.error.code)",
      "console.log(text.value)",
    ].join("\n"),
  },
  {
    peer: "effect",
    entry: "effect/routes",
    output: "/users/7",
    source: [
      'import { Effect, pipe } from "effect"',
      ...routeOf("effect"),
      "const program = pipe(",
      '  parse(user, "/users/7"),',
      "  Effect.fromResult,",
      "  Effect.flatMap(values => Effect.fromResult(render(user, values))),",
      ")",
      "console.log(Effect.runSync(program))",
    ].join("\n"),
  },
  {
    peer: "fp-ts",
    entry: "fp-ts/routes",
    output: "/users/7",
    source: [
      'import * as E from "fp-ts/lib/Either.js"',
      'import { pipe } from "fp-ts/lib/function.js"',
      ...routeOf("fp-ts"),
      'const url = pipe("/users/7", parse(user), E.flatMap(render(user)))',
      "if (E.isLeft(url)) throw new Error(url.left._tag)",
      "console.log(url.right)",
    ].join("\n"),
  },
  {
    peer: "neverthrow",
    entry: "neverthrow/routes",
    output: "/users/7",
    source: [
      ...routeOf("neverthrow"),
      'const url = parse(user, "/users/7")',
      "  .andThen(values => render(user, values))",
      "if (url.isErr()) throw new Error(url.error.code)",
      "console.log(url.value)",
    ].join("\n"),
  },
];
