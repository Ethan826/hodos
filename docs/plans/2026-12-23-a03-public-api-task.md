# A03: the public API follows Zod

Status: draft of 2026-12-23. The owner agreed to the split of the public API into A02 and this task.
It runs after A02. Terms: one Codex task review, then at most seven paid launches and two corrections.
The owner reads the change to `src` before the first paid review.

Read `AGENTS.md`, `docs/code-style.md` and `docs/architecture.md` first, and the design, which the
coordinator adds beside this task. Load the skills `readable-functional-code` (with its
`typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture` from
`.claude/skills`.

## Problem

The public functions return the library's internal `Result`, with `_tag`, `success`
and `failure`. The owner wants the shape that users know from Zod, and functions
that throw.

## Task

Give every function that can refuse text a throwing form and a `safe` form, and give public failures a
`code`. Replace the README with the new one. The design has the signatures.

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
5. (Owner, 2026-12-22) `win32.rootOf` and its types are made in A02 and do not change here.
6. (Coordinator) The file that may throw is `src/facade/throwing.ts`. The
   lint accepts only `throw new Error(message, { cause })` there.
7. (Owner, 2026-12-22) `_tag` becomes `code` in Format, and not in Features. One named
   file, `src/format/public-failure.ts`, may `switch` on `_tag`, by a lint exception, and a
   test shows that every other use outside the core is still refused. The public type is computed from the
   internal one, so a failure without a code does not compile.
8. (Coordinator) Each throwing function is made from its safe form.
9. (Coordinator) `append`, `equals`, `render` and everything else that cannot fail stay as
   they are.
10. (Coordinator) No message or cause holds the caller's text. The message
    is `Hodos refused the input: ` and the codes, joined by a comma and a space.
11. (Coordinator) `Result` is no longer exported from the facade. Tests of
    the core import it from `src/domain/result.ts`.
12. (Owner, 2026-12-22) The result type is `SafeResult`.
13. (Owner, 2026-12-22) The error of `safeDirectoryFrom` has `code: "InvalidName"` with
    `position` and `reason`, as the error of `safeParse` does. The trial lacks this code.
14. (Owner, 2026-12-22) The thrown error is a plain `Error`. Codes keep the internal
    names, such as `InvalidName`. The message lists the codes.
15. (Owner, 2026-12-22) `data` cannot be read before `success` is checked, which is
    stricter than Zod.

16. (Owner, 2026-12-23) The new README lands with this task, with the changes that the owner asks for.
    `tools/gates/readme-example.test.ts`, which allows one example, then compiles and runs every
    TypeScript example of the page and compares its output.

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
| No message or cause holds the caller's text | The failure or the text is added to the message, or the core gains a field with the text |
| Each reader gives the exact path type asked for | A reader's return type is widened to `Endpoint<T>` or `Anchor` |
| `data` cannot be read before `success` is checked | `data?: never` is added to the failure |
| Every example of the README compiles and prints what the page says | One printed line is changed |
| `safeDirectoryFrom` gives `code: "InvalidName"` | The code is left out, as in the trial |
| `_tag` is refused in Format, except in the one file | The exception covers `src/format/**` |
| `throw` is refused everywhere except the one file | The exception covers `src/facade/**` |
| That file throws only `new Error` with a `cause` | The narrower ban is removed |
| `safeParse` of one target bundles no other target and no throw | `safeParse` calls the throwing helper |

## What else changes

**README.** The new page replaces the present one.

**`docs/architecture.md`.** The rows for Features, Format and Facade, the sentence that
recommends `"success" in result` outside the core, and the lint section, which must
name the throw exception.

**`docs/research.md`.** The coordinator adds the decisions and marks "Result shape" as
replaced. The implementer does not edit it.

**A trap in the old tests.** `"success" in result` is true for both forms of the new
result, so a guard written that way passes for a failure. After the change, no test
may use it on a public result.

**A second trap.** `append(base, posix.directoryFrom(["raw"]))` and
`append(posix.root, posix.parse(...))` are compile errors today, and
`path-types.test.ts` relies on that. They become correct code. The misuse is now the
same call with `safeDirectoryFrom` or `safeParse`.

**Tests that read a public result, and change:**

- In `test/facade`: `public-functions.test.ts` and `opacity.test.ts` only. The tests of each
  rule moved to its layer in def5037, and they read the core's own result.
- In `tools/gates`: `posix-cost`, `url-cost` and `win32-cost` (`.fixtures.ts`),
  `posix-oracle` and `win32-oracle` (`.test.ts`).
- The attack table of A01 calls every public reader. Only `test/facade/attack-readers.ts`
  knows how, so only that file changes for the new shape.

**Tests that state the public surface, and change:** `opacity.test.ts` (names at run
time), `facade-types`, `path-types`, `win32-types`, `lint-config` and
`tree-shaking` (`.test.ts`). In `facade-types.test.ts`, a namespace's own constants
count as `readonly` and re-exported ones do not, so both sides of three comparisons
need the existing `Namespace` type. `path-types.test.ts` is at the limit of 250 lines
in the trial, so new rows need a second file.

**Tests of the core, which keep `_tag`:** everything in `test/domain`, `test/features` and
`test/format`, the comparisons with Effect in `test/facade`, and `type-lambda` in
`tools/gates`.

**New tests:** the pairs, the throw exception, and bundles of the safe
and the throwing readers. The helper that makes a bundle moves to a fixtures file that
both bundle tests import.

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
- Every promise in the table has a test that was seen to fail with the named change.
  The bundle test's list of forbidden text is also shown to be present in the throwing
  bundle. Bun rewrites `throw new Error(` as `throw Error(`, so the first spelling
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
