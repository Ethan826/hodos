# G02b: wrong values, sentences with tests, files on real disks and random cases

Issues 40, 41, 55 and 58. The base is `core-tidy` with G02a, because `docs/claims.json` names tests of it.

Read `AGENTS.md`, `docs/code-style.md` and `docs/architecture.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`. `AGENTS.md` lists other skills, which are not in this worktree. The coordinator follows those.

## What is missing

Every fault that the review of 2026-12-25 found had passed `bun run check`. This session adds a gate for some of those kinds of fault.

| Issue | Gate | What it finds |
| --- | --- | --- |
| 40 | `untyped-matrix.test.ts` | A function that answers a value of the wrong kind with a `TypeError`, a text or a success, and an export that nobody listed |
| 41 | `claims.test.ts` | A sentence of the README that is new, changed or without its test, and an example that fails with one of the two path services |
| 58 | `disk-names.test.ts` | A name that Hodos accepts and a real disk refuses, changes or puts elsewhere |
| 58 | `random-run.ts` | A fault that the fixed cases of the check never meet |

## Start from the spike

Run `git apply docs/plans/2026-12-27-g02b-values-claims-disk-spike.patch`. It has all the code and tests of this task. `src` changes for one reason: `ReducerAppend.combineAll` refuses a value that is no list.

Read every line as a strict reviewer would, against `docs/code-style.md`, the four skills and the rulings below, and correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is. Do not rewrite code only to have changed something.

## Input domain

- The matrix passes the 47 values of `untyped-values.fixtures.ts` in each argument of 298 functions. Outside: a value that runs code of its own, such as a `Proxy`, a forged private symbol, and two arguments that are only wrong together.
- The claims cover the sections that `docs/claims.json` lists, and the examples of the README and of `docs/examples.md`.
- The disk test asks Node on the system that runs it. `real-windows.fixtures.ts` asks .NET too. Outside: links, network disks, and disks other than the one with the temporary folder.

## Rulings

All are settled. The numbers after "Owner" are those of the owner's list of decisions, which is not in this worktree. The coordinator vouches for them.

1. (Owner, 135) The matrix has one permanent exception, the provider of the fp-ts entry. The gate fails when it no longer occurs.
2. (Coordinator) Every sentence of a listed section is in `docs/claims.json`, with its tests or with the reason that no test can show it. A test counts only if its name is written out in the file, and if it is not skipped. The gate sees a skip only if it is written in the call of the test. The comment in `claims.test.ts` names this limit.
3. (Owner, 55 and 56) The right codes are those of 1.1.0. The matrix compares the code, and not only that there is one. For a list, it expects `NotAList` for a value that is no list, and the code of the item for a wrong item.
4. (Owner, 135) `combineAll` of a value that is no list throws `NotAList`, as `directory` does, also for an array with a hole. A `Set`, a generator and every other iterable still work. A text counts as no list, the empty one too, and so does an object made with `new String`.
5. (Owner, 135) The copy example reads its path with `parseLenient`.
6. (Owner, 119) Generated names are created on real disks. The right name is the asked one, unit for unit. Only on macOS is its form NFD right too, and only there may the disk refuse the one name with an unassigned character.
7. (Owner, 119) The normal check has the same cases every time. The scheduled run takes a new seed and prints it first. The `check` script gives the seed with `--import ./tools/gates/property-seed.ts` (Owner, 139).
8. (Owner, 139) `segment` and `uploadSegment` keep accepting characters that Unicode has not assigned. macOS refuses to store them.
9. (Coordinator) The function that gathers the items of an iterable is `gatherItems` in `src/domain/iterable.ts`. The typed routes will add another function, `itemsOf`, to `src/domain/list.ts`.
10. (Coordinator) The disk test uses the Unicode version of Node to tell which characters macOS refuses. If Node knows newer characters than the disk, a generated name can fail there. Such a failure is a finding for a person. The scheduled run uses Linux and Windows only, whose disks take every character.
11. (Coordinator) The random run finds the generated tests by their imports. A new way to generate cases needs a change there, and `random-run.test.ts` names four files that it has to find.

## Tests to turn green

The patch has them. If an assertion is too weak, you may make it stricter: name the fault that it lets through, show that the stricter test fails with that fault, and list it in the handoff. Never make an assertion looser.

| File | Tests | Must fail for |
| --- | --- | --- |
| `tools/gates/untyped-matrix.test.ts` | 17 | A `TypeError`, one with a failure as its cause, an `Error` without a failure, a text, a success, another code, a failure without a code, an export with no row, a row with no export, an entry with no exports, a function in the row of a constant |
| `test/facade/wrong-kinds-in-instances.test.ts` | 8, of them 6 new | A `combineAll` that takes a number, a text, a text object or a hole, that refuses a generator, or that changes the order |
| `tools/gates/disk-names.test.ts` | 6 | No file, a replaced file, a wrong name, a listing that nobody compares |
| `tools/gates/random-run.test.ts` | 8 | A seed that is printed and not used, a failure that exits with 0, a normal check with new cases in each run |
| `tools/gates/readme-reading.test.ts` | 15 | A sentence of the README on reading, saving or comparing paths that is false |
| `tools/gates/claims.test.ts` | 8 | A new, changed or missing sentence, a missing section, an empty list, a test that is gone or skipped, an example that fails with one service, an exception that is out of date |
| `test/facade/readme-claims.test.ts` | 17 | A sentence of the README whose own example gives another answer |

Existing files that the patch changes: `wrong-kinds-in-instances.test.ts` gets tests, one line of `gate-lint.test.ts` reads the longer `check` script, and the copy example of `docs/examples.md` has another input. No existing assertion changes.

## Rules

- In `src`, change only what the ruling on `combineAll` needs. Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`, `README.md`, `CHANGELOG.md`, `.github`, `bun.lock`, or anything in `docs` but `claims.json` and the copy example. In `package.json`, only the `check` script changes, as the patch has it.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries.
- Do not commit, do not use the network, and do not install anything in the project.
- Do not run the speed tests (`tools/gates/*cost*.test.ts`), `bun run check`, which includes them, or `bun run check:windows`. GitHub runs them.
- You may run, as often as you like: `git apply` of the spike, `node --test <files>`, `node tools/gates/runtime-corpus.ts`, `node tools/gates/random-run.ts` (about 40 seconds on a Mac), `node_modules/.bin/tsc --noEmit -p <project>` for `.`, `test` and `tools/gates`, `node_modules/.bin/prettier --check .`, `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` for `vendor`, `layers`, `lint`, `gate-lint` and `recursion`, `bun run prose` and `bun run baseline`.
- All tests but the speed tests: `node --import ./tools/gates/property-seed.ts --test $(find tools/gates -name '*.test.ts' ! -name '*cost*') "test/**/*.test.ts"`. Run nothing else at the same time.
- Do not record a list or the corpus again to make a test pass. If an answer differs, report the call.
- If you correct behavior of a gate, add a test and watch it fail before the correction. Apart from that, make no deliberate defects. The coordinator plants them after your work.
- If you rename a test that `docs/claims.json` names, change the name there too. Imports stand at the top of a file.
- Before you give `node --test` a pattern, check that it matches a file. Without a file, Node runs every test, the speed tests included.

## Done when

Your work is complete when every test above passes, no existing test changed beyond what the patch changes, the commands above exit 0 with no test skipped, and the handoff is written. If a command is denied, quote the denial in the handoff and do not get the same result another way. Then finish the work that does not need that command.

The handoff is your final message. It lists what you changed in the patch and why, the files that you read and left as they were, and each command with its exit code. Work left to the coordinator goes under the heading "For the coordinator", and so does a question that this task leaves open, with what the code does now. Neither is a reason to write "Work incomplete". Write those words only if you stopped early.

## For the coordinator

- Add the scheduled workflow. The coordinator has it in a patch of its own. It ran for the spike on Linux and Windows and passed (run 52154268211).
- Give the new paragraph of the copy example a prose review.
- Add the row for `combineAll` to `docs/decisions.md`, and the gates to `docs/architecture.md`, after a prose review.
- Issues to close after landing: 40, 41, 55 and 58. Issue 44 stays open for the contract page.

## Task review

Claude reviewed the first version of this task and its spike on 2026-12-27 (my6dyfa1-e1nvjz), with eight findings and no blocker. The coordinator checked each.

| Finding | Answer |
| --- | --- |
| F1, two codes for one argument | Corrected. The matrix expects one code for each kind of wrong list |
| F2, the order | Corrected. The test joins two different directories |
| F3, the fixed seed | Corrected. A test runs a probe twice without a seed |
| F4, a text object | Corrected, and in the ruling on `combineAll`. `directory` refuses it with the same code |
| F5, newer characters on macOS | Ruling 10 |
| F6, the command for all tests | Corrected |
| F7, skipped tests | The gate accepts only files that the check runs. The limit for skips stays and is named |
| F8, how the random run finds tests | Ruling 11 |
