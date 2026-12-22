# P02: tests for the path core

Read `AGENTS.md`, `docs/architecture.md` and
`docs/plans/2026-12-21-path-core-evidence-plan.md` first, then "Later
decisions" in `docs/research.md`. Load the skills `readable-functional-code`
(with its `typescript.md`), `test-first`, `exact-and-total` and
`decision-core-architecture` from `.agents/skills` or `.claude/skills`.
Follow the first one in full in every new file, test files included, except
where it exempts tests. An earlier attempt at this work passed every gate
and was rejected for its style.

## Problem

`src` holds the path core, which the owner has read and approved. No test in
the repository runs it. `bun run check` would stay green if `append` swapped
its operands. The layer gate refuses every file under `test`, so the tests
cannot be added until it has rules for them.

## Task

1. Extend the gates to admit tests at `test/<layer>/`.
2. Write the tests in the table below.
3. Add a short example of the API to `README.md`, which a test runs. Beside
   it, list what a valid path gives no protection against: the four items
   at the end of the evidence plan (F5), with arrays altered to get around
   their type added to its item on forged values (F4).

Do not change `src`. If a test shows a defect there, leave the test failing,
and report it in the handoff with the input and both results.

## The API under test

`src/facade/index.ts` exports nine values: `posix`, `url`, `append`,
`equals`, `textOf`, `segmentsOf`, `targetOf`, `anchorOf` and `endpointOf`.
`posix` and `url` each have `segment`, `empty`, `root`, `directory` and
`file`. The TSDoc in `src` states what each one promises.

A path or a segment has no readable property. Its data sits behind a symbol
that is not exported, and the functions above read it.

## Input domain

- Any JavaScript string may reach `segment`, unpaired surrogates included.
- `directory` takes any ordinary array of segments, whatever its length. A
  sparse array counts as ordinary, and its holes are skipped.
- Owner, 2026-12-21: an array altered to get around its type is outside the
  promise, as a cast is. TypeScript accepts
  `Object.assign([name], { filter: () => [] })` and
  `Object.assign([name], { 0: "../x" })` without a cast. Do not test what
  they do, and do not change `src` for them (F4).
- Paths of 200,000 segments work.
- Values forged with a cast, `any` or reflection on the hidden symbol are
  outside the library's promises. A test may use reflection to see whether
  the hidden data is frozen.

## Rulings (settled)

1. Owner: the behavior is as `src` has it. `Result` is `Success` with
   `success` or `Failure` with `failure`. `targetOf` reads paths only.
2. Owner: `append` works directly, `append(base, child)`, and curried,
   `append(child)(base)`. Hodos exports no `pipe`.
3. Admission, from research section 3. Both targets refuse the empty string,
   `.`, `..`, NUL and any unpaired surrogate. POSIX also refuses `/`. URL
   also refuses `/`, `\`, U+0001 to U+001F and U+007F, and nothing more.
   When several faults apply, the first in this order is reported: empty,
   dot, unpaired surrogate, forbidden character. `index` is the UTF-16 index
   of the first offending unit of that kind.
4. Coordinator: a test at `test/<layer>/**` may import, from `src` and from
   `test`, its own layer and the layers that `architecture.layers.json`
   gives it. Format's type-only limit on Features holds for its tests. A
   test may also import `node:test`, `node:assert/strict` and `fast-check`.
   A Facade test may import `effect` and its subpaths. Every other target
   fails, Node built-ins in Runtime tests included. `src` never imports
   `test`.
5. Coordinator: files under `test` keep the inventory rules of `src`, with
   one exception: a regular file at exactly `test/tsconfig.json`. Unresolved
   imports and cycles fail in both trees. Lint refuses dynamic `import()` in
   tests, as it does in `src`.
6. Coordinator: the inventory still needs at least one file under `src`. A
   project with tests alone fails as empty.
7. Coordinator: the recursion audit covers `src` only. It compares its scan
   with exactly the `src` part of the inventory. The lint gate compares with
   the whole inventory.
8. Coordinator: `tsconfig.json` includes `src` only, so that `src` sees no
   Node globals. `test/tsconfig.json` extends it with Node types. `check`
   compiles both. The lint configuration names both projects, and the lint
   fixture builder creates both.
9. Coordinator: tests that run the TypeScript compiler or read files belong
   in `tools/gates/`, because ruling 4 keeps those imports out of `test`.
10. Coordinator: a check that a type is exact must refuse `any`. Mutual
    assignability alone accepts it. The usual check, which compares two
    generic functions, breaks `no-unnecessary-type-parameters` in linted
    files. Refuse `any` separately, or make the check in `tools/gates/`.
    Include one control for `any` and one for a wider union.

11. Coordinator: these tests come after the code, so `test-first` asks for a
    mutant of each. Make mutants in disposable copies outside the worktree,
    or in a temporary directory, never in the worktree's `src`. The handoff
    lists each mutant and the test that failed (F1).
12. Coordinator: the TSDoc gate that `typescript.md` mentions needs
    TypeScript 7 and is not part of this slice. Write the TSDoc; review
    checks it. `gate-integrity` is not in the repository, and this task's
    tables stand in for it. Read nothing outside the worktree for either
    (F2).
13. Coordinator: the two wrong appends corrupt only the names. Each keeps
    the base's anchor and the child's endpoint. Run them as controls on
    relative directories, where both are lawful monoids, with fixed
    operands `a` and `b` that show each failure (F6).
14. Coordinator: stripping a directory from a path is defined when the
    anchors match, the directory's names are a prefix of the path's, and
    what is left is a legal relative path. A file therefore keeps at least
    one name (F6).

The coordinator tried rulings 4 to 8 in a scratch clone on 2026-12-21. A
trial test passed, a Domain test that imported the Facade was refused, and
the gate tests passed.

## Tests

Write each law once, as a function of an implementation, and run it on
`posix` and `url` in both styles of `append`. Await every `fc.assert`: in
fast-check 5 it returns a promise. Build generators from valid and invalid
categories written in the test. Never filter with the library's validator.

### The library

| Fact | Counterexample the test must catch |
| --- | --- |
| Composition is associative over every composable triple: a relative or absolute start, and a directory or file at the end. The empty directory is the identity on each side where it applies | An append that treats the root or the file case differently |
| `append` agrees with plain list concatenation of the operands' texts, and keeps the base's anchor and target and the child's endpoint | Swapped operands; keeping only the first nonempty path |
| Fold law, with string concatenation: the fold of `a . b` is the fold of `a` followed by the fold of `b` | The same two |
| Strip law, with a prefix test written in the test: stripping `a` from `a . b` gives `b`, and if stripping `a` from `p` gives `b`, then `a . b` is `p`. Build `p` apart from `a`, as a real prefix case and as a case that does not match, and assert that each kind ran | The same two; a second half that never runs |
| Both wrong appends of the evidence plan stay in the suite as controls. Each passes associativity and identity, and fails concatenation, fold and strip, each by an assertion | A suite that cannot tell a lawful append from the right one |
| `append(child)(base)` equals `append(base, child)` | A curried form that swaps its arguments |
| `directory(names)` holds exactly the given names in order, and equals the fold of its one-name directories. `empty` has none and is relative, `root` has none and is absolute, `file(name)` has one and is relative. Compare the target, anchor, endpoint and names of each with values written in the test (F7) | A constructor that drops, reorders or merges names; a fault that two constructors share |
| Admission matches an independent rule, error and index included, on every string up to four units long over `a`, `.`, `/`, `\`, `%`, NUL, U+0001, U+007F, U+0080, U+D800 and U+DC00 | A surrogate pair refused; a different order of errors |
| The same for each code point from U+0000 to U+00A0 and for U+D7FF, U+D800, U+DBFF, U+DC00, U+DFFF, U+E000 and U+10FFFF, alone and between two letters | A range that starts or ends one off; `\p{Cc}` for URLs |
| Accepted text is kept exactly: composed and decomposed accents, a surrogate pair, both letter cases, `%2F`, `...`, `CON`, `a:b`, `?`, `#`, `~`, and names with leading, trailing or only spaces | A validator that trims, normalizes, folds case or decodes |
| Paths, segments, their hidden records, the arrays from `segmentsOf`, and `posix` and `url` are frozen, for every constructor and for `append`. First assert that the hidden record was found and is an object, since `Object.isFrozen(undefined)` is true (F8) | Any one missing freeze; a check that inspects nothing |
| Changing the array passed to `directory` afterwards changes nothing, and its holes are skipped. Assert first that the caller's array is not frozen (F8) | A stored reference; a constructor that freezes the caller's array |
| A path and a segment have no own string keys. A copy made with a spread or `Object.assign`, given readable fields that contradict every reader, still reads as the original (F8) | Data moved to readable fields |
| Two 200,000-segment paths append to the right contents. Two such paths built apart are equal, and unequal once the last name differs | A call that spreads its arguments; recursion; an equality that compares references |
| `equals` holds for pairs with the same parts, built apart. It agrees with a comparison written in the test over pairs that differ only in one name, order, length, letter case, Unicode form, anchor or endpoint | Comparing lengths or first names only; ignoring the anchor or endpoint |
| The result type is exact for a relative or absolute base with a directory or file child, for both targets: directly, curried, and through Effect's `pipe` | An API that widens to a union or to `any` |
| Each misuse below fails to compile with its exact error code and line, and a corrected twin compiles | An API that accepts it |
| The facade's runtime exports are exactly the nine above, and each target has exactly its five members | An extra export or member |
| The README example compiles and runs, read from `README.md` by the test | An example that no longer matches the API |

Misuses, in both styles where they apply: a child of another target;
appending after a file; an absolute child; a raw string; an array passed to
`file`; a segment of another target passed to `file` or `directory`;
`equals` on two targets; `append` and `equals` on two paths taken from
values of type `typeof posix | typeof url` (building such a path is legal,
combining two is not); an object literal with readable fields in place of a
path or a segment; `targetOf` on a segment; `textOf` on a path; `.pipe` on a
path. Run the cross-target cases in both directions, and the piped cases
through Effect's `pipe` as well (F9). Compile them from strings with the compiler API. Do
not use `@ts-expect-error`.

### The gates

| Fact | Counterexample the test must catch |
| --- | --- |
| Every ordered pair of layers is judged as approved from `test/A` to `src/B` and from `test/A` to `test/B`, for value and type imports | A gate that lets tests import anything, or checks one destination only |
| Every layer's tests are judged against `node:test`, `node:assert/strict`, `fast-check`, `effect`, an `effect` subpath, `node:fs` and another installed package. A relative import whose path only looks like an allowed package fails (F10) | An allowlist wider than ruling 4; a match on a prefix or a substring |
| From `src`, an import of `test`, `node:test` or `fast-check` fails | A gate that relaxed `src` |
| Under `test`, each of these fails: a link, a hidden file, a `.d.ts` or non-TypeScript file, a file outside a layer, an undeclared layer, an empty undeclared layer, a second `tsconfig.json`, a link at `test/tsconfig.json`, an unresolved import and a cycle. A regular `test/tsconfig.json` passes (F10) | A gate that dropped the inventory rules for tests |
| The real gate finds a test file that no source file imports, and lint reports a test file missing from its scan (F10) | A gate that sees only files reachable from `src` |
| Tests with no file under `src` fail as empty | Counting test files as source |
| With test files present, recursion in `src` still fails, and a source file missing from the audit's scan is named. The corrected source passes | An inventory check loosened to admit tests |
| Dynamic `import()` in a test fails lint, and a corrected twin passes | The gap that dependency-cruiser cannot see |
| An `fc.assert` whose promise is dropped fails lint in a test, and its awaited twin passes (F11) | A property that fails after its test was reported as passed |
| A Node global fails to compile in `src` and compiles in `test` (F11) | One project with Node types for both trees |

## Rules

- No runtime dependency. No cast, non-null assertion, suppression comment,
  or skipped or focused test.
- Do not edit `src`, `AGENTS.md`, `architecture.layers.json`, `vision.md`,
  `docs/research.md`, `tools/vendor`, `.claude/skills`, `.agents`,
  `bun.lock` or the dependencies in `package.json`.
- Keep every existing test and its assertions. The one exception is "tests
  are refused until layer-local test rules exist", which rulings 4 and 5
  replace.
- The lint fixture builder also serves the vendor gate's tests. Keep
  `fixture-types.d.ts` visible in both of its compiler projects (F12).
- Install nothing and make no commit.

## Done when

- `bun run check` runs the existing gates, compiles both projects and runs
  `node --test` on the library tests, in under one minute.
- `docs/architecture.md` describes the rules for tests, and `README.md` no
  longer says the test suite is still to come.
- The handoff lists each command run with its exit code, and each one that
  could not be run.

The coordinator then runs the check in a fresh clone and mutates copies of
`src`: swapped operands, a dropped operand, the curried form reversed, each
admission rule removed, the surrogate and forbidden-character rules swapped,
each freeze removed, the array copy removed, the hole filter removed, and
each part of `equals` removed. Each mutant must fail a library test by an assertion or a type error. Moving the
empty or dot rule changes no result, since neither fault can occur with
another, so it is not on the list (F3).

F-numbers are findings of task review mxy0kx82-l6fioq.
