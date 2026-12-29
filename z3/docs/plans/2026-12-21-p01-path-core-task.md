# P01: path core

> Superseded on 2026-12-21. The owner rejected the first implementation's
> style, and its session was stopped and closed as interrupted. The library
> code was rewritten, and the owner read it first. [P02](2026-12-21-p02-path-core-tests-task.md)
> covers only the tests and the gate changes. Rulings 6 and 7 and the table of
> readable properties no longer hold; see "Opaque values" in
> `docs/research.md`.

Read `AGENTS.md`, `docs/architecture.md`, sections 2, 3 and 4 of
`docs/research.md` with its "Later decisions", and
`docs/plans/2026-12-21-path-core-evidence-plan.md` first. The skills that
`AGENTS.md` names are not in this worktree. The rules you need from them
are in this task and in those documents (F1).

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
posix.file(name)         // relative file, exactly one segment
url.segment(text)        // the same five members for URL paths
append(base, child)
append(child)            // returns (base) => append(base, child)
equals(left, right)
```

It also exports the types `Path`, `Segment`, `Result`, `InvalidSegment`,
`Target`, `Anchor`, `DirectoryEndpoint`, `FileEndpoint` and `Endpoint`. No
class is exported as a value.

What a consumer can read, all of it readonly (F3):

| Value | Properties |
| --- | --- |
| Path | `target`, `anchor`, `endpoint`, `segments` |
| Segment | `target`, `text` |
| `EmptySegment` | `_tag` |
| `DotSegment` | `_tag`, `text`, which is `"."` or `".."` |
| `UnpairedSurrogate`, `ForbiddenCharacter` | `_tag`, `index` |

## Input domain

- Any JavaScript string may reach `segment`, unpaired surrogates included.
- `directory` takes any array of segments that TypeScript accepts. A sparse
  array type-checks; its holes are skipped, so no path holds `undefined`
  (F2).
- Callers without types, and values forced with a cast or `any`, are
  outside this slice.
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
6. Coordinator: errors are data with a `_tag`, as listed above. `index` is
   the UTF-16 index of the first offending unit. When several apply,
   report the first in this order: empty, dot, unpaired surrogate,
   forbidden character. `Result` is
   `{ ok: true, value } | { ok: false, error }`, as in the research.
7. Coordinator: a path and a segment are instances of classes that are not
   exported as values, with a private `#` field and an invariant type
   witness declared by a `declare` field. They are frozen, and the input
   array is copied without its holes and frozen. A plain object of the
   same shape does not type-check as either.
8. URL endpoints are named `trailingSlash` and `noTrailingSlash`, and
   POSIX ones `dir` and `file` (accepted decision 8).
9. Owner, 2026-12-21: `equals` takes any two paths of one target, whatever
   their anchors and endpoints, and compares anchor, endpoint and segment
   texts exactly. Paths of two targets do not type-check, so no runtime
   test covers that case (F4).
10. Coordinator: Domain holds the types, admission, the path value and
    composition. Features holds the two-style `append`. The Facade holds
    no logic.
11. Coordinator: `src` imports with `.ts` specifiers, so that Node runs the
    tests without a build. `tsconfig.json` gains
    `allowImportingTsExtensions`, `rewriteRelativeImportExtensions` and
    `erasableSyntaxOnly`, and includes `src` only. `test/tsconfig.json`
    extends it with Node types. `src` still sees no Node globals.
12. Owner, 2026-12-21: `file` takes one segment. A list typed as nonempty
    can be emptied with `pop()` before the call, which gave a file with no
    name. Longer files come from `append(directory, file)`, and every file
    has at least one segment (F2).
13. Coordinator: the layer gate now admits tests at `test/<layer>/**`. A
    test in a layer may import what that layer may import, from `src` and
    from `test`, and its own layer. It may also import `node:test`,
    `node:assert/strict` and `fast-check`. A Facade test may import
    `effect`. Everything else fails, and `src` never imports `test`.
    Format's type-only limit on Features holds for its tests too. Tests
    keep the inventory rules of `src`, with one exception: a regular file
    at exactly `test/tsconfig.json`. Unresolved imports and cycles fail.
    Dynamic `import()` is refused in tests by lint, as in `src` (F12).
14. Coordinator: the recursion audit still covers `src` only. It compares
    its scan with the source part of the inventory, exactly. The lint gate
    compares with the whole inventory (F10).
15. Coordinator: `check` compiles `test/tsconfig.json` as well. The lint
    configuration names both compiler projects. The lint fixture builder
    creates both, and its existing diagnostics stay as they are (F11).

A coordinator prototype of 169 lines met rulings 1 to 3, 7, 8 and 10
under the current lint, layer and recursion gates, with no cast.

## Tests

Write each law once, as a function of an implementation, and run it on
`posix` and `url`, in both styles of `append`. Await every property.
Generators are built from valid and invalid categories written in the
test. They never filter with the library's validator.

| Fact | Counterexample the test must catch |
| --- | --- |
| Composition is associative over every composable triple, with a directory or file at the end and a relative or absolute start; the empty directory is the identity on both sides where it applies | An append that treats the root or the file case differently |
| `append` agrees with plain list concatenation of the operands' segment texts, and keeps the base's anchor and the child's endpoint | Swapped operands; keeping the first nonempty path |
| The fold law with string concatenation. The strip law in both directions, with a prefix test written in the test: stripping `a` from `a . b` gives `b`, and if stripping `a` from `p` gives `b` then `a . b` is `p` | The same two |
| `directory(parts)` holds exactly the given segments in order, and equals the fold of its one-segment directories. `empty` has no segments, `root` has none and is absolute, `file(name)` has one | A constructor that drops, reorders or merges segments |
| `append(child)(base)` equals `append(base, child)` on independent operands | A curried form that swaps its arguments |
| Two wrong appends are kept as controls: one swaps its operands, one returns the first if it is nonempty and else the second. Each passes associativity and identity, and fails each of concatenation, fold and strip by an assertion | A suite that cannot tell a lawful append from the right one |
| Admission matches an independent rule on every string up to four units long over `a`, `.`, `/`, `\`, `%`, NUL, U+0001, U+007F, U+0080, U+D800 and U+DC00, error and index included | A surrogate pair refused; an error order other than ruling 6 |
| Admission of every code point from U+0000 to U+00A0, alone and between two letters, for both targets; and of U+D7FF, U+D800, U+DBFF, U+DC00, U+DFFF, U+E000 and U+10FFFF | `\p{Cc}`; a range that starts or ends one off |
| Accepted text is kept exactly: composed and decomposed accents, emoji, both letter cases, `%2F`, `...`, `CON`, `a:b`, `?`, `#`, `~`, and names with leading, trailing or only spaces | A validator that normalizes, trims, folds case or decodes |
| Paths, segments and segment arrays are frozen, from every constructor and from `append`, for both targets. Writing to each throws. Changing the array passed to `directory` changes nothing, and holes in it are skipped | A stored reference; a constructor that forgets to freeze |
| Two 200,000-segment paths, built separately, append to the right contents and compare equal; changing the last segment makes them unequal | A call that spreads its arguments, recursion, or an equality that compares references |
| `equals` agrees with a comparison of anchor, endpoint and text lists written in the test, over pairs that differ in one segment, order, length, letter case, Unicode form, anchor or endpoint | Comparing lengths or first segments only; ignoring the anchor or endpoint |
| The result type is exact for all four forms of `append` (relative or absolute base, directory or file child), for both targets, directly, curried, and through Effect's `pipe`. A mutual-assignability check in the test's types decides this | An API that widens to a union |
| Each misuse below fails to compile with its exact error code and line, and each has a corrected twin that compiles | An API that accepts it |
| The facade's runtime exports are exactly `append`, `equals`, `posix` and `url`; each target has exactly its five members; no path or segment has a `pipe` member | An exported class; an extra member |
| Every ordered pair of layers is judged as approved from `test/A` to `src/B` and from `test/A` to `test/B`, for value and type imports. Every layer's tests are judged against `node:test`, `node:assert/strict`, `fast-check`, `effect`, `node:fs` and another package | A gate that lets tests import anything, or checks only one destination |
| From `src`, an import of `test` or of `fast-check` fails. In `test`, each illegal file kind, an unresolved import, a cycle, a file outside a layer and a second `tsconfig.json` fail | A gate that relaxed `src`, or dropped the inventory rules for tests |
| Recursion in `src` still fails the audit with test files present, and a source file missing from its scan is named | An audit whose inventory check was loosened to admit tests |

Misuse cases, in both styles where they apply: another target; appending
after a file; an absolute child; a raw string; an array passed to `file`;
a segment of another target; `equals` on two targets; two paths built from
an undecided `posix`-or-`url` value; a plain object with a path's or a
segment's shape.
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
  `test`, which ruling 13 replaces.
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

F-numbers are findings of task review mxxwxdl8-a7asm3.
