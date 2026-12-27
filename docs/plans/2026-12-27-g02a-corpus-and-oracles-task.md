# G02a: answers of each runtime, and rules compared with other programs

Issues 42 and 43. The base is `core-tidy`, which has 1.1.1 and three commits of documents.

Read `AGENTS.md`, `docs/code-style.md` and `docs/architecture.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`. `AGENTS.md` lists other skills, which are not in this worktree. The coordinator follows those.

## What is missing

Every fault that the review of 2026-12-25 found had passed `bun run check`. This session adds a gate for some of those kinds of fault.

| Issue | Gate | What it finds |
| --- | --- | --- |
| 42 | `runtime-corpus.test.ts` | An answer that differs between two versions of Node, or on Bun |
| 43 | `oracles.test.ts`, `oracle-characters.test.ts` | A rule that disagrees with CPython, Perl, `URL`, `TextDecoder`, `TextEncoder`, the normalizer of the runtime or the code pages of Windows |

## Start from the spike

Run `git apply docs/plans/2026-12-27-g02a-corpus-and-oracles-spike.patch`. It has all the code and tests of this task. It adds 24 files and changes none.

Read every line as a strict reviewer would, against `docs/code-style.md`, the four skills and the rulings below, and correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is. Do not rewrite code only to have changed something.

## Input domain

- The corpus has 5,223 texts, for the main entry. The adapters are compared with the main entry by other tests.
- The recorded lists are `reserved-names.json` (CPython 3.13.12) and `unicode-sets.json` (Perl 5.38.2, Unicode 15.0). A gate never fetches anything and never runs Python or Perl.

## Rulings

All are settled. The numbers after "Owner" are those of the owner's list of decisions, which is not in this worktree. The coordinator vouches for them.

1. (Owner, 65 and 66) The corpus records the answers for each runtime, and the comparison with CPython is a gate.
2. (Coordinator) `every-runtime.txt` has the answers that may not depend on the runtime, and `unicode-<version>.txt` the ones that may. A runtime with no file fails, and the gate prints the command that records one.
3. (Owner, 99 and 100) Seven characters that a code page turns into `/`, `\` or `:` pass inside an upload name. The gate lists them, and an eighth fails.
4. (Coordinator) The four recordings for Unicode are those of Node 22.0.0 (15.1), Node 24 (16.0), Node 26 (17.0), and Bun 1.5.0 on Linux and Windows (18.0). On macOS, Bun has the Unicode version of the system.

## Tests to turn green

The patch has them. Do not change an assertion in them.

| File | Tests | Must fail for |
| --- | --- | --- |
| `tools/gates/runtime-corpus.test.ts` | 10 | A changed answer, a missing Unicode version, an empty recording, a failure with a new field |
| `tools/gates/oracles.test.ts` | 11 | A name on which Hodos and CPython differ, a list with another digest, a reader that differs from `URL`, an escape that decodes to a slash, an eighth character inside a name |
| `tools/gates/oracle-characters.test.ts` | 7 | A set of characters that differs from Perl's, a wrong length in bytes, a normal form that leads out of the folder |

## Rules

- Change nothing in `src`, `docs`, `test`, `tools/vendor`, `.claude/skills`, `.github` or the root of the repository. This session adds files to `tools/gates` and `tools/packed-library` only.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries.
- Do not commit, do not use the network, and do not install anything in the project.
- Do not run the speed tests (`tools/gates/*cost*.test.ts`), `bun run check`, which includes them, or `bun run check:windows`. GitHub runs them.
- You may run, as often as you like: `git apply` of the spike, `node --test <files>`, `node tools/gates/runtime-corpus.ts`, `node_modules/.bin/tsc --noEmit -p <project>` for `.`, `test` and `tools/gates`, `node_modules/.bin/prettier --check .`, `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` for `vendor`, `layers`, `lint`, `gate-lint` and `recursion`, `bun run prose` and `bun run baseline`.
- All tests but the speed tests: `node --test $(find tools/gates -name '*.test.ts' ! -name '*cost*') "test/**/*.test.ts"`. Run nothing else at the same time.
- Do not record a list or the corpus again to make a test pass. If an answer differs, report the call.
- If you correct behavior of a gate, add a test and watch it fail first. The coordinator makes the deliberate defects.

## Done when

Your work is complete when every test above passes, no existing test changed, the commands above exit 0 with no test skipped, and the handoff is written. If a command is denied, quote the denial in the handoff and do not get the same result another way. Then finish the work that does not need that command.

The handoff is your final message. It lists what you changed in the patch and why, the files that you read and left as they were, and each command with its exit code. Work left to the coordinator goes under the heading "For the coordinator", and so does a question that this task leaves open, with what the code does now. Neither is a reason to write "Work incomplete". Write those words only if you stopped early.

## For the coordinator

- Add the step for the corpus to the job `oldest-node`, from `workflows.patch`.
- Add the gates to "What the check covers" in `docs/architecture.md`, after a prose review.
- Issues to close after landing: 42, 43 and 36.
