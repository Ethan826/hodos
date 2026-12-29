# U01: names that a Windows code page turns into another path, for 1.1.0

The owner approved these terms on 2026-12-26: one Claude review of this task, then Codex implements and corrects and Claude reviews, at most four paid launches (implement, review, correct, review).

Read `AGENTS.md`, `docs/code-style.md` and `docs/architecture.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`.

## What is wrong

A program can check a name with `uploadSegment` and then convert it to an older Windows character set, a code page. When the page lacks a character, Windows writes a similar one. 1.0.1 accepts names that then lead to another place.

| Name | After the conversion | Answer today | Answer wanted |
| --- | --- | --- | --- |
| `a´..´b` (U+00B4) | `a/../b` on 860, 861, 865 and 1253 | accepted | `LookAlike` at 1. The same for U+02CA and U+1FFD |
| `Škoda.pdf` (U+0160) | `\koda.pdf` on 860 | accepted | `LookAlike` at 0. The same for a name that starts with U+0301 or U+0341, and for `S` or `Ｓ` (U+FF33) with U+030C after it |
| `aŠ..Šb` | `a\..\b` on 860 | accepted | `LookAlikeName` |
| `••` (U+2022) | `..` on 28591 and other pages | accepted | `LookAlikeName` |
| `C：a.txt` (U+FF1A) | `C:a.txt` | accepted | `LookAlikeName`. The same for U+0589, U+2026, U+2236, U+2A74, U+FE13 and U+FE55 |

The old list of characters was written by hand, and no test compared it with Windows. Run 52049408622 asked Windows Server 2025 and Windows 11 on ARM about every character from U+0080 to U+FFFF on 137 code pages. Both gave the same answers, which are in `test/facade/code-pages.fixtures.ts`.

## Start from the spike

Run `git apply docs/plans/2026-12-27-u01-upload-names-spike.patch`. It holds all the code and all the tests. Your work is to read every line of it as a strict reviewer would, against the documents above and the rulings below, and to correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is.

## Input domain

Every text that reaches `uploadSegment` or `safeUploadSegment`, on every target and service, in every entry. A value that is not text gives `NotText`, as today.

A program may also normalize the name (NFC, NFD, NFKC or NFKD) before it converts it. The rules cover that order.

Outside the domain:

- pages where the byte 0x5C is shown as another character, such as `Ö` on the 7-bit page 20107
- the second byte 0x5C of a character on page 932, because refusing it would refuse common Japanese characters
- a name that ends up in a subfolder, such as `aŠb.pdf`. It stays below its folder

## Rulings

1. (Owner, decision 98) The fix goes into 1.1.0.
2. (Owner, decision 99) The characters, the pattern with dots, and the rule for one character before a colon. Chinese, Japanese and Korean characters and digits may stand before it. The coordinator reads "Chinese" as the scripts Han and Bopomofo. A colon look-alike later in a name passes, as in `議事録：最終.docx`.
3. (Owner, decision 100) Hodos fails closed. A name that starts with `Š` is refused, also when it is written as `S` and U+030C. `file-Škoda.pdf`, `Dušan Šimek.pdf` and `šunka.pdf` pass.
4. (Coordinator) The new rules come last, so a name that 1.0.1 refused keeps its failure. No new code is added.
5. (Coordinator) The rules are in `src/features/upload-converted.ts`. An option for callers who stay in Unicode is issue 51 and no part of this task.
6. (Coordinator) `README.md`, `CHANGELOG.md` and `docs` are not part of this task. The comments in `src` are. The list of rules in the 15 comments on `uploadSegment` has the new rules as rule 15.
7. (Coordinator) `uploadSegment` of the Effect entry for Windows moves to `src/facade/effect/win32-upload.ts`, because of the limit on lines, as the main entry did in 1.1.0.

## Tests to turn green

The patch holds them. Do not change an assertion in them.

| File | Without the rules | Asserts |
| --- | --- | --- |
| `test/facade/upload-converted.test.ts` | 4 of 5 fail on the first spike, which lacked the NFKD form | The table above with more spellings, ordinary names that pass, the order of the faults, every text of up to three pieces on every page of the table, as it is and in the four normal forms, and every character that becomes `S` before U+030C |
| `tools/gates/real-windows.fixtures.ts` | runs on GitHub only | Windows still replaces exactly the characters of the table |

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

Your work is complete when the tests above pass, no existing test changed, the commands above exit 0 with at least 2,201 tests and none skipped, and the handoff is written. If a command is denied, quote the denial in the handoff and do not get the same result another way. Then finish the work that does not need that command.

The handoff is your final message. It lists what you changed in the patch and why, the files that you read and left as they were, and each command with its exit code. Work left to the coordinator goes under the heading "For the coordinator". So does a question that this task leaves open, with what the code does now. Neither is a reason to write "Work incomplete". Write those words only if you stopped early.

## For the coordinator

- The spike passed the local check: 2,201 tests. Each planted defect of `mu.py` was caught. The sweeps `forms.ts` and `two.ts` found no name that leads out of its folder.
- The spike before the task review passed all eight jobs on GitHub (run 52052278710), the speed tests, real Windows and Node 22.0.0 among them. The changes after the review have not run there.
- After this task: rows for decisions 98 to 100 in `docs/research.md`.
- The public repository describes this gap once the task is pushed. Push the task only together with the fix.

## Task review

Claude reviewed this task on 2026-12-26 (`my5b9gv4-nohd96`). The coordinator checked its thirteen findings against the code.

| Finding | Result |
| --- | --- |
| F1, `Ｓ` with U+030C passes and becomes `Š` under NFKC | Real. The rules read the NFKD form, with a test |
| F2, the public comments do not list the new rules | Fixed in 15 files. Ruling 6 |
| F3, the comment on `LookAlikeName` | Fixed |
| F4, the cited page does not describe the replacement | True. The comments now cite the published tables |
| F5, one dot and spaces between separators | The rule needs two dots now. `aŠ. Šb` passes |
| F6, the order of two rules has no test | Two rows added |
| F7, the sweep leaves out normalization | Added |
| F8, F9, the helper `textsOf` and a pattern in two parts | Fixed |
| F10, Bopomofo, and a colon later in a name | Ruling 2 |
| F11, the decisions are not in `docs/research.md` | The coordinator adds them after this task |
| F12, claims about macOS and about letters | The first has a source now. The tables that the comments cite show the second |
| F13, the reviewer ran no tests | The coordinator ran them |
