# U02: upload names that a code page turns into `~`, `-` or an escape, for 1.1.1

The owner approved these terms on 2026-12-27: one Claude review of this task, then Codex implements and corrects and Claude reviews, at most four paid launches (implement, review, correct, review).

Read `AGENTS.md`, `docs/code-style.md` and `docs/architecture.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`.

## What is wrong

A program can check a name with `uploadSegment` and then convert it to an older Windows character set, a code page. When the page lacks a character, Windows writes a similar one. 1.1.0 covers the characters that become `/`, `\`, `.` or `:`. It accepts names in which another sign appears.

| Name | After the conversion | Then |
| --- | --- | --- |
| `a%2ƒ..%2ƒ..%2ƒb` (U+0192) | `a%2f..%2f..%2fb` on 22 pages | A program that decodes it gets `a/../../b`, outside the folder |
| `a‰2fb` (U+2030) | `a%2fb` on 16 pages | `a/b` |
| `GIT～1` (U+FF5E) | `GIT~1` on 65 pages, and under NFKC | Windows can open `.git` by this short name |
| `～root` | `~root` | A shell reads it as a home folder |
| `─rf` (U+2500) | `-rf` on 1251, 1252 and 1253 | A program can read it as an option |
| `%7eroot`, `%2drf`, `GIT%7e1` | unchanged | A server that decodes them gets `~root`, `-rf` and `GIT~1` |

Each is accepted today, and the wanted answer is `LookAlikeName`.

Run 52062204432 asked Windows Server 2025 and Windows 11 on ARM about every character from U+0080 to U+FFFF on 137 code pages. Both gave the same answers. In the patch, `tools/gates/code-page-signs.txt` has the 369 characters and results that matter here, in 205 lines.

## Start from the spike

Run `git apply docs/plans/2026-12-27-u02-upload-signs-spike.patch`. It has all the code and all the tests. Read every line of it as a strict reviewer would, against the documents above and the rulings below, and correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is.

## Input domain

Every text that reaches `uploadSegment` or `safeUploadSegment`, on every target and service, in every entry. A value that is not text gives `NotText`, as today.

A program may normalize the name (NFC, NFD, NFKC or NFKD), then convert it to one code page, then decode its escapes once.

Outside the domain:

- a name that becomes a device name, such as `còn.txt` (ruling 3)
- a letter with a tilde that NFD or NFKD splits before the conversion, as in `Niñ1.txt` (ruling 4)
- a name that becomes invalid on Windows, such as one with `“`, which becomes `"`
- a colon later in a name, which the owner settled for 1.1.0
- a name that ends up in a subfolder without an escape, such as `¼` as `1/4`

## Rulings

"Decision" is a number in the owner's list, which is not in this worktree. The coordinator vouches for the quotes.

1. (Owner, decision 116) Hodos fails closed. The characters that can become `~` count as `~`, for short names and at the start. So `1～3.pdf`, `ch1～3.pdf` and `～メモ～.txt` are refused, and `1月～3月.xlsx` and `2025～2026.pdf` pass.
2. (Owner, decision 118) A name that starts with a character that can become `-` is refused, also when a space follows, as in `─ notes.txt`.
3. (Owner, decision 118) `còn.txt` passes. "Còn" is a common Vietnamese word.
4. (Owner, decision 118) A decomposed `Niñ1.txt`, with U+0303, is refused. The usual spelling, with U+00F1, passes.
5. (Coordinator, under decision 100) `‰` counts as a percent sign, and a character that can become a hexadecimal digit counts as that digit. `100‰.txt` and `100%écologique.pdf` pass.
6. (Coordinator) The new rule comes last, so a name that 1.1.0 refused keeps its failure. No new failure code is added.
7. (Coordinator) `unsafeEscape` and `shortNameShape` move to `src/features/upload-patterns.ts` without a change, because two files use them now.
8. (Coordinator) `README.md`, `CHANGELOG.md` and `docs` are not part of this task. The comments in `src` are, and the list of rules in the 15 comments on `uploadSegment` gets rule 16.
9. (Owner, decision 121) `%7e` and `%2d` count as `~` and `-` at the start of a name and in the form of a short name. Elsewhere they pass, as in `foo%7Ebar.txt`.

## Tests to turn green

The patch has them. Do not change an assertion in them.

| File | Without the rule | Asserts |
| --- | --- | --- |
| `test/facade/upload-signs.test.ts` | 1 of 3 fails | The names above with more spellings, ordinary names that pass, and the order of the faults |
| `tools/gates/upload-chains.test.ts` | 1 of 2 fails | Every recorded character in each place where a sign or a digit matters, and every text of three pieces after five starts, through each normal form, each page and a decoder |
| `tools/gates/real-windows.fixtures.ts`, through the changed `windows-code-pages.ps1` and `windows-code-pages.fixtures.ts` | runs on GitHub only, and the changed script has not run yet | Windows still replaces exactly the characters of both tables |

No existing test changes.

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`, `README.md`, `CHANGELOG.md`, `docs`, `.github`, `bun.lock` or `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries.
- Do not commit, do not use the network, and do not install anything.
- Do not run the speed tests (`tools/gates/*cost*.test.ts`), `bun run check`, which includes them, or `bun run check:windows`. GitHub runs them.
- You may run, as often as you like: `git apply` of the spike, `node --test <files>`, `node_modules/.bin/tsc --noEmit -p <project>` for `.`, `test` and `tools/gates`, `node_modules/.bin/prettier --check .`, `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` for `vendor`, `layers`, `lint`, `gate-lint` and `recursion`, `bun run prose` and `bun run baseline`.
- All tests but the speed tests: `node --test $(find tools/gates -name '*.test.ts' ! -name '*cost*') "test/**/*.test.ts"`. Run nothing else at the same time.
- If you correct behavior, add a test and watch it fail first. Do not make deliberate defects to try the tests. The coordinator does that.

## Done when

Your work is complete when the tests above pass, no existing test changed, the commands above exit 0 with at least 2,208 tests and none skipped, and the handoff is written. If a command is denied, quote the denial in the handoff and do not get the same result another way. Then finish the work that does not need that command.

The handoff is your final message. It lists what you changed in the patch and why, the files that you read and left as they were, and each command with its exit code. Work left to the coordinator goes under the heading "For the coordinator". So does a question that this task leaves open, with what the code does now. Neither is a reason to write "Work incomplete". Write those words only if you stopped early.

## For the coordinator

- The spike passed the local check: 2,208 tests, none skipped. All 95 planted defects of `mut.py` were caught. The first round missed 19, which led to a stricter chain test and three entries fewer in the table.
- The expected answers of the Windows gate equal the saved log of run 52062204432, 6,508 lines on each machine. The changed script itself has not run on Windows.
- One check of an ASCII name takes about as long as in 1.1.0 (2 microseconds). `議事録：最終版.docx` takes 7 where it took 2, and 120 times `é` takes 69 where it took 6. The speed tests have not run. If they fail, the limit is the owner's decision.
- The public repository describes this gap once the task is pushed. Push the task only together with the fix, and a probe round only with the owner's word.
- After this task: the README (a text in front of a name has to be longer than `file-` for `1～3.pdf`), the changelog, `docs/windows-names.md`, `docs/research.md`, the advisory, and then issue 51.

## Task review

Claude reviewed this task on 2026-12-27 (`my5f949u-hxgflm`). The coordinator checked its twelve findings against the code.

| Finding | Result |
| --- | --- |
| F1, `%7eroot` and `GIT%7e1` pass, and decode to `~root` and `GIT~1` | Real. Ruling 9, with tests that failed first |
| F2, `™™™™～3.pdf` passes, because the rule counted `™` as two characters | Real. Fixed, with tests that failed first |
| F3, F4, F5, F10, wording of this task | Fixed |
| F6, F7, F9, comments | Fixed |
| F8, a wrapper around `rewrite` | Fixed |
| F11, the names that pass were checked on one target | Now on three |
| F12, no speed test has run | True. See above |
