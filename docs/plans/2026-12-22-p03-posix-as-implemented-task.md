# P03: audit the core helpers and POSIX text, as implemented

Status: approved by the owner on 2026-12-22.

Read `AGENTS.md`, `docs/architecture.md`, and "Later decisions" in
`docs/research.md` first. Load the skills `readable-functional-code` (with its
`typescript.md`), `test-first`, `exact-and-total` and
`decision-core-architecture` from `.claude/skills`, and follow the first one in
full.

## Problem

The code named here was written on 2026-12-22 by the coordinator, outside
Tarlatan. The coordinator also wrote its tests and chose the ways to break it.
No independent reviewer has read it. The one part of that day's work that did
get a review, the lint for the gate tests, had three real defects that its
tests had missed.

Part A is on `main`. Part B was on `main`, and the owner had it taken out. It
is in the worktree when the session opens, uncommitted, exactly as it was
written.

| Part | Holds | Files |
| --- | --- | --- |
| A | `directoryFrom`; `Option`, `Result` and `flow`; the type lambda, type classes and instances; tree-shaking | in `src/domain`: `flow`, `holes`, `invalid-text`, `option`, `result`, `segment-rules`, `segment`, `segments`, `type-lambda`, `type-classes`, and the three `*-instances`. In `test/facade`: `directory-from`, `effect-names`, `instances`, `laws`. `tools/gates/tree-shaking.test.ts` |
| B | `posix` and `url` as module namespaces; `posix.render`, `posix.parse`, `posix.parseLenient` | every file with an uncommitted change |

## Task

Treat every claim about this code as unproven, those in its comments and tests
included.

1. Audit parts A and B against the rulings and the promises below. For each
   promise, look for an input that breaks it before you read its tests.
2. Audit the tests. For each promise, name the test that would fail if the code
   broke it. Where there is none, or it would crash and not fail an assertion,
   add or correct a test.
3. Correct each defect with the smallest change. Write the failing test first,
   and show in the handoff that it failed.
4. If you find no defect in a file, leave the file as it is. Do not rewrite code
   that is correct, and do not change a name in the public API.

An audit that finds nothing is a valid result, if the handoff shows what was
tried.

## Input domain

- Any JavaScript string may reach `segment`, `directoryFrom`, `parse` and
  `parseLenient`, unpaired surrogates and very long texts included.
- An ordinary array of texts may have holes and may be 200,000 long.
- Values made with a cast, `any` or reflection, and arrays altered to get
  around their type, are outside the promises.
- Windows paths and URL text are not in this task. Later sessions cover them.

## Rulings (settled)

Rulings 1 to 8 are decisions of the owner of 2026-12-22. The record of 5 to 8
left the repository with part B, so they are restated here.

1. `directoryFrom` gives only the first failure, as `{ position, reason }`. The
   text is left out.
2. Absence in the core is an `Option`. `undefined` is read in one place,
   `fromNullishOr`.
3. An internal helper that does what an Effect function does has its name and
   behavior, and a test compares the two.
4. The type lambda follows Effect's encoding, with no module augmentation. The
   instances are internal. A bundle holds only what it imports.
5. `posix` and `url` are module namespaces.
6. `render` joins text itself, without `node:path`. Tests use `node:path` as a
   reference. `docs/architecture.md` still says that renderers use Node, so
   correct that sentence.
7. `parse(anchor, endpoint, text)` accepts exactly what `render` writes. The
   caller states the anchor and endpoint, and gets that type back.
8. `parseLenient` also accepts a directory with no separator at the end,
   repeated separators between names, a lone dot for the empty directory, and
   one `./` at the start. It refuses `..`, a dot between names, a separator
   after a file, `//` at the start, and an empty text.
9. Coordinator: the empty relative directory is written `./`. Every other
   directory ends in one separator, and a file in none.
10. Coordinator: the errors of a reader are `InvalidRoot`, `WrongAnchor` and
    `WrongEndpoint`, each with what was expected where that applies, and
    `InvalidName` with `position` and `reason`. None holds the input text.

## Promises to test

| Promise | A version that would break it |
| --- | --- |
| `parse(render(path))` is `path` for every path | A renderer that drops the root of a path with no names |
| `render(parse(text))` is `text` for every accepted text | A reader that repairs a spelling and says nothing |
| `parse` refuses every other text, with the reason that applies first | A reader that accepts `/./` as the root |
| What `parseLenient` accepts, it reads as a person would. No accepted text turns into a path with another root or other names | A rule that removes `./` and makes a relative text absolute |
| Rendering a joined path equals joining the rendered paths | A join that leaves `./` in the middle |
| No public function throws, or needs more than linear time or memory, on any string | A pattern that backtracks, or a spread of a long array |
| Each helper agrees with Effect's | A `fromNullishOr` that drops `0` |
| Each instance obeys the laws of its type class, and the law tests refuse an instance that only looks lawful | An action that does nothing |
| A bundle of one function holds no rules or readers that it does not use | A package that no longer declares itself free of side effects |

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`,
  `architecture.layers.json`, `vision.md`, `docs/research.md`, `docs/plans`,
  `bun.lock`, or the dependencies in `package.json`.
- Keep every existing assertion, unless it is wrong. If one is wrong, say so in
  the handoff with the input and both results.
- No casts, non-null assertions, suppression comments, skipped tests or new
  allowlist entries.
- Run mutants in a copy outside the worktree, one at a time, with a limit on
  time and on memory. Never compare or print a long value with `deepEqual`.
  Four mutants at once crashed the owner's computer on 2026-12-22.
- Install nothing and make no commit.

## Done when

- `bun run check` passes. It ran 385 tests on this code before the session.
- The handoff has a row for each promise: what was tried, on which inputs, the
  test that guards it, and the result.
- The handoff lists each defect with the input that shows it, each file changed
  and why, and each command with its exit code.
- It says what was not examined.

The reviewer reads parts A and B whole, and not only the changes of this
session. The coordinator adds no findings of its own to the reviewer's brief.
After the review the coordinator runs the check in the worktree and in a fresh
export. Closing, landing and pushing come back to the owner.
