# T01c1: the gate tests meet the lint, and the core refuses more globals

Status: done on 2026-12-22 by the coordinator, with no paid launches.

What changed from the draft:

- There were nine test files and 356 tests when the work began.
- Ruling 9 changed. New helpers are named `*.fixtures.ts` and follow the
  test rules, because they hold test data. The lint covers them.
- The gate tests have their own command, `check-gate-lint.ts`, so that the
  output that existing tests pin for `check-lint.ts` stays the same.
- `Float16Array` needs a declaration in the fixtures, because the compiler
  library of this project does not have it.

How it was checked: every file that a gate test writes and every value that
it asserts was recorded before and after. No fixture changed and no test
title was lost. 18 error checks became stricter, by exact message, and 24
checks that only narrowed a type gave way to exact types. Ten mutants of the
new rules and two planted breaches each failed at the gate meant to catch
them.

A review on 2026-12-22 found three gaps, all confirmed and fixed: the test
command skipped gate tests in nested folders, fixtures alone satisfied the
rule that a gate test must exist (ruling 2), and a link to a clean file
passed. The mutants had missed them because each one broke a rule the tests
already covered. None asked what the runner itself would run.

Read `AGENTS.md` and the section "Lint and recursion gates" of
`docs/architecture.md` first. Load the skills `readable-functional-code`
(with its `typescript.md`) and `test-first` from `.claude/skills`.

## Problem

`bun run check` lints `src` and `test` but not `tools`. A coordinator run on
2026-12-22, at commit ff6023f, put `tools/gates/*.ts` under the same
configuration and counted 676 breaches: 347 in the eight test files and 329
in the other fifteen files. The largest groups in the tests:

| Rule | Breaches |
| --- | ---: |
| Line width over 80 | 226 |
| A `test(...)` call whose promise is dropped | 57 |
| `Array<T>` style | 19 |
| A template literal with a number or an unknown value | 13 |
| A confusing `void` expression | 10 |
| Unsafe use of `any` | 8 |
| `function` declarations | 7 |

`layer-gate.test.ts` (408 lines) and `lint-profile.test.ts` (421 lines) also
pass the limit of 250.

The core also accepts mutable and shared memory. In a probe, Domain accepted
all 18 names in ruling 3.

T01c is split because its two halves check each other. This task changes the
gate tests while the gate code stands still. T01c2 then rewrites the gate
code while the tests stand still.

## Task

1. Lint `tools/gates/**/*.test.ts` in `bun run check`, with the rules that
   `test` has, and correct every breach.
2. Refuse the names in ruling 3 in Domain and Features.
3. Pin how the core treats a computed key held in a variable (ruling 4).

## Input domain

- The files linted are the files under `tools/gates` whose names end in
  `.test.ts`. Today there are eight. Splitting a file adds more.
- The other files under `tools/gates` stay outside the lint until T01c2.
- `tools/vendor` and `tools/agent-baseline` are never linted.

## Rulings (settled)

1. Coordinator: the gate tests get the `test` configuration through the
   shared function in `lint-config.js`, with no rule removed or relaxed for
   them. If a rule cannot be met, stop and report the line and the rule.
2. Coordinator: the scan is compared with an inventory of the directory, as
   it is for `src` and `test`. A missing, extra or unreadable file fails, and
   so does an empty list of gate tests.
3. Coordinator: Domain and Features refuse `WeakRef`,
   `FinalizationRegistry`, `SharedArrayBuffer`, `Atomics`, `ArrayBuffer`,
   `DataView`, `Int8Array`, `Uint8Array`, `Uint8ClampedArray`, `Int16Array`,
   `Uint16Array`, `Int32Array`, `Uint32Array`, `Float16Array`,
   `Float32Array`, `Float64Array`, `BigInt64Array` and `BigUint64Array`, by
   the rule that refuses `Map` now. That rule sees a use as a value. It
   misses a type, such as a parameter of type `Map` (probe, 2026-12-22). Do
   not add a rule for types: the owner asked for no more guardrails. Say in
   `docs/architecture.md` that types are not covered. `ArrayBuffer` and
   `DataView` were not in the plan. They are here because they give the same
   mutable memory. The outer layers may still use all of them.
4. Owner, 2026-12-22: the core refuses a destructured computed key that is a
   variable named `_tag`, as in `({ [_tag]: x }: T) => x`. The rule already
   does this. Add the fixture row that pins it, in both core layers.
5. Coordinator: every existing assertion stays. A test may be renamed, moved
   to another file, or have its text wrapped. Its inputs and expected values
   do not change. The handoff maps each moved test to its new file.
6. Coordinator: split the two long files by subject. A shared table or
   helper moves to a file that both import.
7. Coordinator: a fixture string that is over 80 columns is split so that its
   value does not change. Do not shorten the fixture.
8. Coordinator: `await` each `test(...)` call at the top level, as the files
   under `test` do.
9. Coordinator: `lint-fixtures.ts` and `compiler-fixture.ts` are not test
   files by name. They wait for T01c2, but a new helper written for this task
   meets the lint rules that `src/program` has.

## Tests

| Fact | Counterexample the test must catch |
| --- | --- |
| A cast, a dropped promise and an 81-column line each fail in a gate test, and each corrected twin passes | A configuration whose glob misses `tools/gates` |
| A gate test may use a loop, `let`, `await` and `.length`, as a file under `test` may | A configuration that gives gate tests the source rules |
| A gate file that is not a test is not scanned, and the printed count shows what was | A glob that takes in all of `tools` and hides the result |
| A gate test left out of the scan fails and is named, and an empty list of gate tests fails | A run that passes because it linted only `src` |
| Each name in ruling 3 fails in Domain and in Features when used as a value, and passes in Runtime | A rule in one core layer, or in every layer |
| The row in ruling 4 fails in both core layers with the exact message | A selector that goes back to literal keys only |

## Rules

- Do not change `src`, `test`, `tools/vendor`, `tools/agent-baseline`,
  `AGENTS.md`, `architecture.layers.json`, `vision.md`, `docs/research.md`,
  `bun.lock` or the dependencies in `package.json`.
- Change gate code that is not a test only where the task needs it: the lint
  configuration, its inventory and its command.
- No casts, non-null assertions, suppression comments, skipped tests or new
  allowlist entries, outside fixtures that exist to fail.
- Run mutants one at a time, never in parallel. Do not compare or print a
  long value with `deepEqual`; assert its shape first. Four parallel mutants
  exhausted the memory of the owner's computer on 2026-12-22.
- Install nothing and make no commit.

## Done when

- `bun run check` passes, prints how many gate tests it linted, and takes
  under one minute. It took about 10 seconds on 2026-12-22.
- The number of tests is at least 333, and each of the 333 existing tests is
  still there or mapped to its new name.
- `docs/architecture.md` says that gate tests are linted, gives 329 breaches
  as what remains for T01c2, and lists the globals in ruling 3.
- The handoff lists each command with its exit code, each mutant with the
  exact title of a test that failed, and each test that moved.

The coordinator then runs the check in the worktree and in a fresh export,
compares the test titles before and after, and plants a cast in a gate test
and a `Uint8Array` in Domain. Each plant must fail at the lint gate.
