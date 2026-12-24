# G01: end a refusing gate without crashing Node on Windows

Approved by the owner on 2026-12-24. Terms: no task review, and at most four paid launches, of which one may be a
correction. Each round is tested on GitHub through a temporary branch, `probe/g01`. Landing and pushing `main` need a
separate approval.

Read `AGENTS.md`, `docs/code-style.md` and `docs/architecture.md` first. Load the skills `readable-functional-code`
(with its `typescript.md`) and `test-first`.

## Problem

A gate refuses by throwing an error that nothing catches. Node 26.6 on Windows then sometimes crashes while it shuts down
([nodejs/node#56645](https://github.com/nodejs/node/issues/56645)), and the process ends with 3221226505 and not 1. On
2026-12-24 this failed the test "changed executable verifier cannot run through any gate" on `windows-2025`, in run
51620493802.

On `windows-2025`, the coordinator made `check-vendor.ts` refuse 10,000 times. Node crashed 41 times. When a copy of the
file caught the error and set the exit code, it never crashed in 10,000 refusals. That was run 51622108950.

## Task

1. Add `tools/gates/gate-command.ts` with one function, `runGateCommand`. It runs the gate it is given, which may be
   async. If the gate throws, it prints the error with `console.error` and sets `process.exitCode` to 1. Its comment
   gives the reason and the link above.
2. The five `check-*.ts` files in `tools/gates` do all their work in one `await runGateCommand(...)`. A gate that already
   sets `process.exitCode` keeps doing so inside it.
3. In `gate-process.test.ts`, the test "standalone ESLint configuration" starts `eslint.config.js` directly with Node, so
   the configuration's error ends the process uncaught. ESLint needs the configuration to throw, and it stays as it is.
   The test imports the configuration in a child process that catches the error, prints it and sets the exit code.
4. In the same file, the test of a changed verifier covers `check-gate-lint` too, passes the child's error output to its
   assertion on the exit status, and refuses a line that starts with `Node.js v`. Node prints that line only after an
   error that nothing caught.

What each gate accepts, refuses and prints about a refusal stays the same, apart from Node's own lines around an
uncaught error.

## Promises to test

| Promise | A change that must make a test fail |
| --- | --- |
| A gate that throws ends with 1 and prints the error, and Node prints no version line | `runGateCommand` does not set the exit code. It does not print the error. It throws the error again |
| A gate that finds nothing wrong ends with 0 | `runGateCommand` always sets the exit code |
| Each `check-*.ts` file has only imports and one `await runGateCommand(...)`. The test finds the files by listing the folder, finds five or more, and reads their syntax with the TypeScript compiler | `check-layers.ts` stops using the function |

The first two rows need tests of their own in `gate-command.test.ts`, each with a child process.

## Rules

- Change only the files named above. Do not change `src`, `test`, `package.json`, `AGENTS.md`, `docs`, `tools/vendor`,
  `.claude/skills`, `eslint.config.js` or the lint.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries. No test loses a case.
- Install nothing, make no commit and use no network. Do not make a copy of the whole project.

## Done when

The implementer's work is complete when `bun run check` passes on macOS with none skipped and at least 1,506 tests, each
change in the table has been seen to fail, and the handoff is written. The handoff is the final message. It lists each file
changed and why, each command with its exit code, and each failure shown. The final message says "Work incomplete" only
if the implementer stopped before that.

The coordinator then runs the check on the four runners, and repeats the refusals of the gates on `windows-2025`, 10,000
times in all.

## The trial

The coordinator made these changes on a copy on 2026-12-24. The whole check passed on macOS, with 1,506 tests, and every
change in the table made a test fail.

On `windows-2025`, in run 51628734187, four of the changed gates refused 2,500 times each. Every one of the 10,000 processes
ended with 1. `check-layers.ts` was not in that count, because it does not check the vendored files.
