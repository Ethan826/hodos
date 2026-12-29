# A03: the public API follows Zod

Approved by the owner on 2026-12-23, after A02 landed. Terms: one Codex task review, then at most
seven paid launches and two corrections, with each round tested through the temporary branch
`probe/a03`. The owner reads the change to `src` before the first paid review. If everything passes
and no finding needs a decision of the owner, the approval also covers closing, landing, pushing
`main` and deleting that branch.

Read `AGENTS.md`, `docs/code-style.md` and `docs/architecture.md` first, and
[the design](2026-12-23-a03-public-api-design.md). Load the skills `readable-functional-code` (with its
`typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture` from
`.claude/skills`.

## Problem

The public functions return the library's internal `Result`, with `_tag`, `success`
and `failure`. The owner wants the shape that users know from Zod, and functions
that throw.

## Task

Give every function that can refuse text a throwing form and a `safe` form, and give public failures a
`code`. Test the laws of `equals`. Replace the README with the new one. The design has the
signatures.

## Rulings (settled)

1. (Owner, 2026-12-22) A result is `{ success: true, data }` or
   `{ success: false, error }`. This replaces "Result shape" of 2026-12-21.
2. (Owner, 2026-12-22) `parse` throws and `safeParse` returns the result. The other
   pairs are `parseLenient` and `safeParseLenient`, `segment` and `safeSegment`,
   `directoryFrom` and `safeDirectoryFrom`, `win32.share` and `win32.safeShare`.
3. (Owner, 2026-12-22) A public failure has `code` where the core has `_tag`, in a
   nested `reason` too. The core keeps `_tag`.
4. (Owner, 2026-12-22) The throwing functions throw a real `Error` with the public
   failure as its `cause`. One named file may throw, and a test shows that `throw` is
   refused everywhere else.
5. (Owner, 2026-12-22) `win32.rootOf` and its types were made in A02 and do not change here.
6. (Coordinator) The file that may throw is `src/facade/throwing.ts`. The
   lint accepts only `throw new Error(message, { cause })` there.
7. (Owner, 2026-12-22) `_tag` becomes `code` in Format, and not in Features. One named
   file, `src/format/public-failure.ts`, may `switch` on `_tag`, by a lint exception, and a
   test shows that every other use outside the core is still refused. The public type is computed from the
   internal one, so a failure without a code does not compile.
8. (Coordinator) Each throwing function is made from its safe form.
9. (Coordinator) `append`, `equals`, `render` and everything else that cannot fail stay as
   they are.
10. (Coordinator) No message or cause holds the caller's text, except that `DotSegment` has the
    fixed word `.` or `..`, which the design allows (F4). The message
    is `Hodos refused the input: ` and the codes, joined by a comma and a space.
11. (Coordinator) `Result` is no longer exported from the facade. Tests of
    the core import it from `src/domain/result.ts`.
12. (Owner, 2026-12-22) The result type is `SafeResult`.
13. (Owner, 2026-12-22) The error of `safeDirectoryFrom` has `code: "InvalidName"` with
    `position` and `reason`, as the error of `safeParse` does. The core's `InvalidText` has no
    `_tag`, so this code is added and not renamed (F2).
14. (Owner, 2026-12-22) The thrown error is a plain `Error`. Codes keep the internal
    names, such as `InvalidName`. The message lists the codes.
15. (Owner, 2026-12-22) `data` cannot be read before `success` is checked, which is
    stricter than Zod.

16. (Owner, 2026-12-23) The new README lands with this task, with the changes that the owner asks for.
    `tools/gates/readme-example.test.ts`, which allows one example, then compiles and runs every
    TypeScript example of the page and compares its output.
17. (Owner, 2026-12-23) `equals` is a lawful equality for the paths of each target, and property
    tests show it: reflexive, symmetric, transitive, and in agreement with `render` and `append`.
    The design has the table. `equals` itself does not change.
18. (Owner, 2026-12-23) 1.0 has no entry point for Effect. The adapters for Effect, fp-ts and
    neverthrow follow it. The README says so and promises no date.
19. (Coordinator) No row of `tree-shaking.test.ts` changes. The coordinator's trial passes it as
    it is.
20. (Coordinator) The laws are tried on every small path and not on random ones: each list of at
    most two names from `a`, `ab` and `b`, as a directory and as a file, below each of a few roots.
    Each path is made twice, apart. The law on `render` is in `test/format`, because `test/domain`
    may not import it.
21. (Coordinator) In the attack table every row runs both forms of each function that reads text. The
    safe form must answer as its row says. The throwing form must return the same value, or throw
    an error whose `cause` is the safe form's `error`: `assert.throws` with `name` and `cause` does
    this. `Reading` keeps its keys `strict` and `lenient`, so `attack-context.test.ts` runs both
    forms too and keeps its cases (F12). `reasonAt` in `attack-readers.ts` also checks
    `code: "InvalidName"`, which it would otherwise discard.
22. (Coordinator) `assert.throws` with an object compares fields only. A plain object and a subclass
    of `Error` both pass it. The test of the pairs therefore also checks that
    `Object.getPrototypeOf` of what was thrown is `Error.prototype` (F6). The lint refuses `instanceof`
    in `test/facade`, and the layer gate refuses `node:util` there.
23. (Coordinator) The lint's messages do not change. They speak of `_tag`, which only the core's
    result has, and there `"success" in result` stays right. The two exceptions get fixture tests of
    their own, with code that is accepted and code that is refused (F13).
24. (Owner, in P03) The gate for TSDoc needs TypeScript 7 and is not part of this task. Write the
    TSDoc, and the reviewer reads it (F14).

## Input domain

- Every text that the present readers and constructors take, for all three targets,
  accepted and refused, including unpaired surrogates and empty text.
- Which texts are accepted does not change, and neither does the order in which
  failures are found.
- Values built with a cast or from untyped JavaScript stay outside the promise.

## Promises to test

| Promise | A change that must make a test fail |
| --- | --- |
| A throwing function throws exactly the failure that its safe form returns | The `cause` is left out |
| No failure has `_tag`, at any depth | A nested `reason` is passed on as it is |
| The thrown value is a plain `Error` | A plain object with the same fields is thrown. A subclass of `Error` is thrown |
| The message is exactly the one of ruling 10 | The failure is added to the message |
| No message or cause holds the caller's text, except `.` and `..` | The text given to `safeParse` is added to the public failure. The tests use a text that is easy to find |
| A failure of the core without a code does not compile | A fault is added to the core's type for every name, for Windows names, or for URL paths (`tsc` reports `public-failure.ts`) |
| Each reader gives the exact path type asked for | A reader's return type is widened to `Endpoint<T>` or `Anchor` |
| `data` cannot be read before `success` is checked | `data?: never` is added to the failure |
| Every example of the README compiles and prints what the page says | A printed line of the last example is changed. The last output is no longer marked as `text` |
| `safeDirectoryFrom` gives `code: "InvalidName"` | The code is left out. The attack table alone must also notice |
| `_tag` is refused in Format, except in the one file | The exception covers `src/format/**` |
| `throw` is refused everywhere except the one file | The exception covers `src/facade/**` |
| That file throws only `new Error` with a `cause` | The narrower ban is removed |
| `safeParse` of one target bundles no other target and no throw | `safeParse` calls the throwing helper. `posix.safeParse` uses the Windows reader |
| `equals` is reflexive, also for the same path built apart | It compares the arrays of names by identity |
| `equals` is symmetric | It asks only whether the left names begin the right ones |
| `equals` is transitive | Two names are equal when they share a character |
| `equals` agrees with `render` | It ignores the endpoint. It ignores the letter case of a share |
| `equals` agrees with `append` | It ignores the last name |
| `equals` tells different paths apart | It ignores the anchor and the root |

## What else changes

**README.** The new page is [beside this task](2026-12-23-a03-readme.md). Copy it over `README.md` as it
is. Its links are written for the top folder. Change its text only if an example or a statement is
wrong, and say so in the handoff.

**`docs/architecture.md`.** The rows for Features, Format and Facade. The paragraph that says
"Invalid inputs return tagged errors", which is now true of the core only. The sentence that
recommends `"success" in result` outside the core, which holds for the core's result, while a
public result is read with `if (result.success)`. The lint section, which must
name both exceptions (F5).

**`docs/research.md`.** The coordinator adds the decisions and marks "Result shape" as
replaced. The implementer does not edit it.

**A trap in the old tests.** `"success" in result` is true for both forms of the new
result, so a guard written that way passes for a failure. After the change, no test
may use it on a public result. `windows-cases.fixtures.ts` in `tools/gates` has one on
`win32.segment` that still compiles after the change, and then means something else.

**A second trap.** `append(base, posix.directoryFrom(["raw"]))` and
`append(posix.root, posix.parse(...))` are compile errors today, and
`path-types.test.ts` relies on that. They become correct code. The misuse is now the
same call with `safeDirectoryFrom` or `safeParse`.

**Tests that read a public result, and change:**

- In `test/facade`: `public-functions.test.ts` and `opacity.test.ts`. The tests of each
  rule moved to its layer in def5037, and they read the core's own result.
- In `tools/gates`: `posix-cost`, `url-cost` and `win32-cost` (`.fixtures.ts`),
  `posix-oracle` and `win32-oracle` (`.test.ts`).
- In `test/facade` too: `nested-append.test.ts` and `windows-root.test.ts`, from A02.
- In `tools/gates` too: `windows-rendered.fixtures.ts`, which only `check:windows` runs, so
  `bun run check` compiles it and does not run it.
- The attack table of A01: `attack-answers.ts` makes every expected failure and gets `code`,
  `attack-readers.ts` calls the readers, and `attack-cases.ts` and `attacks.test.ts` follow. The
  files with the attacks do not change.
- `name` and `names` of `test/domain/fixtures.ts` read the core's own result. Tests of the facade
  use the public `segment`, which throws.

**Tests that state the public surface, and change:** `opacity.test.ts` (names at run
time), `facade-types`, `path-types`, `win32-types` and `lint-config` (`.test.ts`). In `facade-types.test.ts`, a namespace's own constants
count as `readonly` and re-exported ones do not, so both sides of three comparisons
need the existing `Namespace` type. `path-types.test.ts` has 247 lines in the trial, and
the limit is 250. `win32-types.test.ts` writes out every variant of the public failures, with no
use of the library's own aliases, and keeps doing so with `code`. `facade-types.test.ts` gains the same
for `SafeResult`. The test of the pairs compares whole results, of a success too (F7). `lint-config.test.ts` lists the selectors that the vendored rules must
have, and gains `ThrowStatement`.

**Tests of the core, which keep `_tag`:** everything in `test/domain`, `test/features` and
`test/format`, the comparisons with Effect in `test/facade`, and `type-lambda` in
`tools/gates`.

**New tests:** the pairs, the exceptions for `throw` and for `_tag`, the laws of `equals`,
and bundles of the safe and the throwing readers. They use `tree-bundle.fixtures.ts`.

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`,
  `architecture.layers.json`, `vision.md`, `docs/research.md`, `docs/plans`, `bun.lock`
  or `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist
  entries. The two exceptions are those of rulings 4 and 7, which the owner approved.
- No test loses a case. A changed test asserts the same facts in the new shape.
- Install nothing, make no commit and use no network.

## Done when

The implementer's work is complete when the checks that they can run have passed and the
handoff is written. What is left to the coordinator (the runs on the runners, the mutants,
deleting a file) goes under the heading "For the coordinator". The final message has the words
"Work incomplete" only if the implementer stopped before their own work was done. Two
launches were lost to that marker, in W01 and in A01.

- `bun run check` passes on macOS, and the coordinator has run it on the four runners of `check.yml` and run
  `check:windows` on both of its own.
- Every promise in the table has a test that was seen to fail. For new behavior the implementer writes
  the test first and sees it fail before the code exists. For the laws of `equals`, whose code exists
  already, the implementer makes each named change to `src/domain/path.ts` in turn, sees the test fail,
  and puts the file back. The handoff says what was seen. The coordinator then repeats every change of
  the table on a copy, one at a time (F1).
- The bundle test shows that each forbidden text can be found: the text of the throw in the throwing
  bundle of the same target, and the text of another target in that target's own bundle (F9). Bun rewrites `throw new Error(` as `throw Error(`, so the first spelling
  would never be found.
- The test of the throw exception checks the lint's message. Checking only that the
  file has some finding passes with the narrower ban removed, because other rules
  report the same lines.
- The number of tests has not fallen, and the handoff gives it before and after.
- The handoff lists each file changed and why, each command with its exit code, how
  each new test was seen to fail, and any question.

## For the reviewer

Look for a public result still read with `in`, a failure that reaches a caller with
`_tag`, a test that lost a case in the move, policy in `src/facade`, and a comment that
says a drive is local.

## Task review

Codex reviewed this task on 2026-12-23 (my0qhrbk-f2uguu) and made 14 findings. None needed a new
decision of the owner. The coordinator tried the new assertions on a copy of the trial: 955 tests and every
gate passed, and each of ten changes made a test or `tsc` fail.

| Finding | Settled in |
| --- | --- |
| F1, who shows that a test fails | "Done when" |
| F2, `InvalidText` has no `_tag` | Ruling 13 and the design |
| F3, Windows facts of A02 that the README lost | The README beside this task |
| F4, the words `.` and `..` | Ruling 10 and the table |
| F5, more of `docs/architecture.md` | "What else changes" |
| F6, a plain `Error` | Ruling 22 and the table |
| F7, exact public types | "What else changes" and the table. `win32-types.test.ts` had most of it |
| F8, the change that leaks text | The table |
| F9, the texts of the bundle test | "Done when" and the table |
| F10, the paths for the laws of `equals` | The design |
| F11, every example of the README | The table |
| F12, `attack-context.test.ts` | Ruling 21 |
| F13, the lint's messages and fixtures | Ruling 23 |
| F14, the gate for TSDoc | Ruling 24, which the owner decided in P03 |
