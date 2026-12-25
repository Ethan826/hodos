/** Programs that use one adapter through its installed package entry. */
export const consumers = [
  {
    peer: "effect",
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
    output: "/srv/neverthrow",
    source: [
      'import { posixPaths } from "hodos-path/neverthrow"',
      'const parsed = posixPaths.parse("abs", "file", "/srv/neverthrow")',
      "const text = parsed.andThen(posixPaths.render)",
      "if (text.isErr()) throw new Error(text.error.code)",
      "console.log(text.value)",
    ].join("\n"),
  },
];
