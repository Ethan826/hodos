# P01: path core

Read `AGENTS.md`, `docs/architecture.md`, sections 2, 3 and 4 of
`docs/research.md` with its "Later decisions", and
`docs/plans/2026-12-21-path-core-evidence-plan.md` first.

## Problem

`src` holds a two-line placeholder. This slice adds the first library code:
validated segments, immutable paths and a total, pipeable `append`, for two
targets, with the evidence that they are right.

## Task

Build the path core for the targets `posix` and `url`. Windows is the next
slice; do not add its names yet. Rendering, parsing, portable names and
the Effect adapters also come later.

The public API, exported from `src/facade/index.ts`:

```ts
posix.segment(text)      // Result<Segment<"posix">, InvalidSegment>
posix.empty              // relative directory, the identity
posix.root               // absolute directory
posix.directory(parts)   // relative directory, zero or more segments
posix.file(parts)        // relative file, one or more segments
url.segment(text)        // the same five members for URL paths
append(base, child)
append(child)            // returns (base) => append(base, child)
equals(left, right)
```

It also exports the types `Path`, `Segment`, `Result`, `InvalidSegment`,
`Target`, `Anchor` and the endpoint types. No class is exported as a value.

## Input domain

- Any JavaScript string may reach `segment`, unpaired surrogates included.
- `directory` and `file` take arrays of segments that TypeScript accepts.
  Callers without types are outside this slice.
- Paths of 200,000 segments work.

## Rulings (settled)

1. Owner, accepted decision 1: composition is total. `append` cannot fail
   or throw.
2. Owner, 2026-12-21: a function that takes a target refuses an undecided
   one at compile time. The API meets this with named constructors, so no
   function takes a target argument. A value of type
   `typeof posix | typeof url` can build a path, and `append` refuses to
   combine two such paths.
3. Owner, 2026-12-21: `append` works directly and in a pipe. Hodos exports
   no `pipe`, and paths have no `.pipe()` method.
4. Admission, from research section 3. Both targets refuse the empty
   string, `.`, `..`, NUL and any unpaired surrogate. POSIX also refuses
   `/`. URL also refuses `/`, `\`, U+0001 to U+001F and U+007F, and
   nothing more: U+0080 to U+009F are accepted. `%`, `?`, `#` and `:` are
   ordinary data. Nothing is normalized, trimmed or decoded.
5. Coordinator: `\p{Cc}` is wrong for ruling 4, since it covers U+0080 to
   U+009F, and a control-character range breaks `no-control-regex`. Use
   another form.
6. Coordinator: errors are data with a `_tag`: `EmptySegment`,
   `DotSegment` with the text, `UnpairedSurrogate` and
   `ForbiddenCharacter` with the UTF-16 index of the first one. When
   several apply, report the first in that order. `Result` is
   `{ ok: true, value } | { ok: false, error }`, as in the research.
7. Coordinator: a path and a segment are instances of classes that are not
   exported as values, with a private `#` field and an invariant type
   witness declared by a `declare` field. They are frozen, and the input
   array is copied and frozen. A plain object of the same shape does not
   type-check as either.
8. URL endpoints are named `trailingSlash` and `noTrailingSlash`, and
   POSIX ones `dir` and `file` (accepted decision 8).
9. Coordinator: `equals` compares target, anchor, endpoint and segment
   texts exactly. Its arguments must have the same path type.
10. Coordinator: Domain holds the types, admission, the path value and
    composition. Features holds the two-style `append`. The Facade holds
    no logic.
11. Coordinator: `src` imports with `.ts` specifiers, so that Node runs the
    tests without a build. `tsconfig.json` gains
    `allowImportingTsExtensions`, `rewriteRelativeImportExtensions` and
    `erasableSyntaxOnly`, and includes `src` only. `test/tsconfig.json`
    extends it with Node types. `src` still sees no Node globals.
12. Coordinator: the layer gate now admits tests at `test/<layer>/**`. A
    test in a layer may import what that layer may import, from `src` and
    from `test`, and its own layer. It may also import `node:test`,
    `node:assert/strict` and `fast-check`. A Facade test may import
    `effect`. Everything else fails, and `src` never imports `test`. The
    lint gate covers both compiler configurations.

A coordinator prototype of 169 lines met rulings 1 to 3, 6 to 8 and 10
under the current lint, layer and recursion gates, with no cast.

## Tests

Write each law once, as a function of an implementation, and run it on
`posix` and `url`, in both styles of `append`. Await every property.
Generators are built from valid and invalid categories written in the
test. They never filter with the library's validator.

| Fact | Counterexample the test must catch |
| --- | --- |
| Composition is associative over every composable triple, with a directory or file at the end and a relative or absolute start; the empty directory is the identity on both sides where it applies | An append that treats the root or the file case differently |
| `append` agrees with plain list concatenation, and keeps the base's anchor and the child's endpoint | Swapped operands; dropping the second path; both pass associativity and identity |
| The fold law with strings, and the strip law, from the evidence plan | The same two |
| `append(child)(base)` equals `append(base, child)` | A curried form that swaps its arguments |
| The two wrong appends are kept as controls. Each passes associativity and identity, and fails each of concatenation, fold and strip by an assertion | A suite that cannot tell a lawful append from the right one |
| Admission matches an independent rule on every string up to four units long over `a`, `.`, `/`, `\`, `%`, NUL, U+0001, U+007F, U+0080, U+D800 and U+DC00, error and index included | `\p{Cc}`; a surrogate pair refused; an error order other than ruling 6 |
| Accepted text is kept exactly, for composed and decomposed accents, emoji, `%2F`, `...` and names with spaces | A validator that normalizes, trims or decodes |
| Changing the array passed to `directory` or `file` changes nothing, and writing to a path, its segments or a segment throws | A stored reference |
| A 200,000-segment path is built, appended and compared | A call that spreads its arguments, or recursion |
| `equals` is an equivalence. It tells apart the same segments as a file and a directory, and as relative and absolute | Comparing joined text, where `["a/b"]` and `["a", "b"]` could agree |
| Each misuse below fails to compile with its exact error code and line, and each has a corrected twin that compiles | An API that accepts it |
| Runtime values match the types: the public exports are exactly those listed, and no class is among them | An exported constructor |
| Every row of the layer table holds for tests, `src` importing `test` fails, and `fast-check` in `src` fails | A gate that lets tests import anything |

Misuse cases, in both styles where they apply: another target; appending
after a file; an absolute child; a raw string; an empty array to `file`; a
segment of another target; two paths built from an undecided
`posix`-or-`url` value; a plain object with a path's or a segment's shape.
A test in `tools/gates/` compiles them from strings with the compiler API.
Do not use `@ts-expect-error`.

## Rules

- No runtime dependency. No cast, non-null assertion, suppression comment
  or skipped test.
- Do not edit `AGENTS.md`, `architecture.layers.json`, `vision.md`,
  `docs/research.md`, `tools/vendor`, `bun.lock` or the dependencies in
  `package.json`. The package entry points stay as they are; publishing is
  a later slice.
- Keep every existing test, except the one that refuses all files under
  `test`, which ruling 12 replaces.
- Every export has TSDoc that states its guarantee. Say for `segment` what
  a valid name does not protect against, from the end of the evidence plan.
- Install nothing and make no commit.

## Done when

- `bun run check` runs the existing gates, then the library tests with
  `node --test`, in under one minute.
- `README.md` shows the API in a short example that the tests also run.
  `docs/architecture.md` describes the test rules of the layer gate.
- The handoff lists each command run with its exit code, and each one that
  could not be run.

The coordinator then runs the check in a fresh export, and mutates the
library: swapped and dropped operands, a missing copy, a missing freeze,
each admission rule removed, and the curried form reversed. Each mutant
must fail a library test.
