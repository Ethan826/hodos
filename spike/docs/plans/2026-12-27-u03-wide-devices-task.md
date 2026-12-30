# U03: device names in fullwidth letters

Issue 60. The base is `core-tidy` with G02b and the new README.

Read `AGENTS.md`, `docs/code-style.md` and `docs/architecture.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`. `AGENTS.md` lists other skills, which are not in this worktree. The coordinator follows those.

## What is missing

`uploadSegment` refuses `NUL.txt`, and accepts the same name in fullwidth letters, `ＮＵＬ.txt`. NFKC, a Unicode normalization that many programs use, writes those letters as ordinary ones. A program that normalizes the checked name then has the name of a Windows device.

## Start from the spike

Run `git apply docs/plans/2026-12-27-u03-wide-devices-spike.patch`. It has all the code and tests of this task:

| File | Change |
| --- | --- |
| `src/domain/win32-names.ts` | `isDeviceName`, which asks the existing pattern |
| `src/features/upload-segment.ts` | The rule `refuseDeviceLookAlike`, last in the list |
| The 15 files in `src/facade` with the public comment on `uploadSegment` | Point 17 of the comment |
| `src/facade/fp-ts/native-upload.ts`, new | `uploadSegment` of the fp-ts path service, moved out of `paths-service.ts`, which would have more than 250 lines. The adapters for Effect and neverthrow have the same file. It is one of the 15 |
| `src/facade/fp-ts/paths-service.ts`, `src/facade/fp-ts/native.ts` | The function is gone from the first, and the second exports it from the new file |
| `test/facade/upload-wide-devices.test.ts`, new | Five tests |
| `test/facade/attack-text-names.ts`, `attacks.test.ts` | "A fullwidth device" is refused, so 98 of the 119 attacks are |
| `tools/gates/runtime-corpus/every-runtime.txt` | One text has another answer |

Read every line as a strict reviewer would, against `docs/code-style.md`, the four skills and the rulings below, and correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is.

## Input domain

Every text that `uploadSegment` takes, on every target and in every adapter. Outside: conversions other than NFKC. The rules for the character sets of Windows are in `upload-converted.ts` and `upload-signs.ts`, and do not change.

## Rulings

All are settled. The numbers after "Owner" are those of the owner's list of decisions, which is not in this worktree.

1. (Owner, 144) A name that NFKC turns into the name of a device is refused, with or without an ending.
2. (Owner, 118 and 144) `còn.txt` and other names that become a device only when a program drops an accent pass.
3. (Owner, 66) The dotless i is an ordinary letter, so `CONıN$` passes.
4. (Coordinator) The code is `LookAlikeName`. The rule comes last, so a name that 1.1.1 refused keeps its failure.
5. (Coordinator) `segment` does not change, because it promises nothing about later conversions.
6. (Coordinator) The changed line of `every-runtime.txt` is right. It is the only recorded answer that this task may change.

## Tests to turn green

The patch has them. If an assertion is too weak, you may make it stricter: name the fault that it lets through, show that the stricter test fails with that fault, and list it in the handoff. Never make an assertion looser.

| File | Must fail for |
| --- | --- |
| `test/facade/upload-wide-devices.test.ts` | A missing rule, NFC in place of NFKC, a rule that drops accents, a rule that comes first or before the rule for accents, a rule that ignores endings, a rule that turns letters into capitals first, another code |
| `test/facade/attacks.test.ts` | A fullwidth device that is accepted |
| `tools/gates/runtime-corpus.test.ts` | Any other changed answer |

## Rules

- Change only the files in the table above. Do not change `README.md`, `CHANGELOG.md`, `docs`, `.github`, `package.json`, `tools/vendor`, `.claude/skills` or `AGENTS.md`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries.
- Do not commit, do not use the network, and do not install anything in the project.
- Do not run the speed tests (`tools/gates/*cost*.test.ts`), `bun run check`, which includes them, or `bun run check:windows`. GitHub runs them.
- You may run, as often as you like: `git apply` of the spike, `node --test <files>`, `node tools/gates/runtime-corpus.ts`, `node_modules/.bin/tsc --noEmit -p <project>` for `.`, `test` and `tools/gates`, `node_modules/.bin/prettier --check .`, `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` for `vendor`, `layers`, `lint`, `gate-lint` and `recursion`, `bun run prose` and `bun run baseline`.
- All tests but the speed tests: `node --import ./tools/gates/property-seed.ts --test $(find tools/gates -name '*.test.ts' ! -name '*cost*') "test/**/*.test.ts"`. Run nothing else at the same time.
- Before you give `node --test` a pattern, check that it matches a file. Without a file, Node runs every test, the speed tests included.
- If you correct behavior, add a test and watch it fail before the correction. Apart from that, make no deliberate defects. The coordinator plants them after your work.
- On macOS, `tools/gates/disk-names.test.ts` fails in your sandbox with `EPERM` for the name with U+0378, because the sandbox answers before the disk does. This is expected. Outside the sandbox the test passes. Report it in one line, and do not change the test.

## Done when

Your work is complete when every test above passes, the commands above exit 0 with no test skipped, apart from the disk test that the rules name, and the handoff is written. If a command is denied, quote the denial in the handoff and do not get the same result another way. Then finish the work that does not need that command.

The handoff is your final message. It lists what you changed in the patch and why, the files that you read and left as they were, and each command with its exit code. Work left to the coordinator goes under the heading "For the coordinator", and so does a question that this task leaves open, with what the code does now. Neither is a reason to write "Work incomplete", and neither is the disk test. Write those words only if you stopped early.

## For the coordinator

- Changelog, README, `docs/decisions.md` and the row of 2026-12-27 in `docs/research.md` get the new rule with the release, after a prose review and the owner's approval. The sentence of the README on names that a conversion could turn into a device gets narrower, and `docs/claims.json` with it.
- The README also has to say that a name such as `NUL•txt` still passes, although an older Windows program can turn it into `NUL.txt`. The owner decided this for 1.1.1 (118).
- The spike: 2,346 local tests pass. Ten planted defects are caught. Of 11,664 names made of fullwidth and ordinary parts, only those that NFKC turns into a device have another answer than in 1.1.1.
- Issue to close after landing: 60.

## Task review

Claude reviewed the first version of this task and its spike on 2026-12-27 (my6g1h09-vstgw4), with eight findings. The coordinator checked each.

| Finding | Answer |
| --- | --- |
| F1, two files not in the table | Corrected |
| F2, the dotless i has no test | Corrected. A rule that turns letters into capitals first fails now |
| F3, "last" is tested only against "first" | Corrected. A rule before the one for accents fails now |
| F4 and F5, two comments | Corrected |
| F6 and F7, the documents | "For the coordinator" names them |
| F8, a dot from an older character set | Settled by the owner (118). The README says it |
