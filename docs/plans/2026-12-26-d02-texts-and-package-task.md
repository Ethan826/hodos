# D02: texts and the package, for 1.1.0

The owner approved the plan of two sessions on 2026-12-26 and has not approved terms for this one yet. The coordinator proposes one Codex review of this task and at most four paid launches (implement, review, correct, review), with rounds on GitHub through `probe/d02`.

Read `AGENTS.md`, `docs/code-style.md` and `docs/architecture.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`. `AGENTS.md` lists other skills, which are not in this worktree. The coordinator follows those.

## What is wrong, or missing

| Issue | Call on 1.0.1 | Answer today | Answer wanted |
| --- | --- | --- | --- |
| 24 | `url.safeParseLenient("abs", "noTrailingSlash", "/a[b]c")`, and the same with a literal `\|` or `^` | `InvalidEncoding` | A path with that name. Browsers send `[`, `]` and `\|` without escapes, and `URL` on Node 22 leaves `^` too |
| 25 | `url.safeParseLenient("rel", "noTrailingSlash", "https:evil.example")` | A path | `InvalidEncoding` at position 0, because a browser reads `https:` as a scheme |
| 33 | `posix.safeUploadSegment("a\u2800b")`, and the same with U+FFF9 | A name | `InvisibleCharacter` |
| 34 | `posix.safeUploadSegment("\u00a0a.txt")` | A name | `LeadingCharacter` |
| 34 | `posix.safeUploadSegment("a\u3000")` and `"a   b"` (three spaces) | A name | `WhiteSpace` at index 1, a new code |
| 38 | `win32.safeShare("wsl$", "Ubuntu")` | `InvalidServer` | A share. Windows shows the files of a Linux distribution there |
| 37 | `npm install --engine-strict hodos-path` on Node 22 | Refused | Installed, with a job on Node 22.0.0 |
| 31 | `import type { CommonPathFault, RefusedText } from "hodos-path/neverthrow"` | No such types | Both types, from the main entry too |
| 35, 39 | `package.json` has no `keywords`. No check asks Windows what `COM0` is | | Keywords, and a probe in the real-Windows job |

## Start from the spike

Run `git apply docs/plans/2026-12-26-d02-texts-and-package-spike.patch`. It holds all the code and all the tests of this task. On GitHub, its tree passed all eight jobs on 2026-12-26 (run 52019747336), the speed tests, real Windows and Node 22.0.0 among them. Before that run the coordinator added `upload-blank-entries.test.ts` and five rows of `upload-segment-examples.ts`, and changed no code in `src`. After the review of this task it also moved the answers of the packed library into `tools/gates/packed-answers.fixtures.ts`, where the lint and the type checks read them.

Your work is to read every line of the patch as a strict reviewer would, against `docs/code-style.md`, the four skills and the rulings below, and to correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is. Do not rewrite code only to have changed something.

## Input domain

| Function | Argument | A right value | Another kind of value |
| --- | --- | --- | --- |
| `url.parseLenient`, `url.safeParseLenient`, in every entry | the text | a text | `NotText`, as today |
| `uploadSegment`, `safeUploadSegment`, on every target and service, in every entry | the name | a text | `NotText`, as today |
| `win32.share`, `win32.safeShare`, and the root in the Windows and native readers | the server | a text of the present alphabet, or `wsl$` in any ASCII letter case | `InvalidServer` from `share`, `InvalidRoot` from a reader, as today |

Outside the domain: the anchor and the endpoint of a reader when they are not one of the right words, and a value that is not a path, a name or an extension. Task D03 covers those. The strict URL reader does not change.

## Real inputs

- Every text of up to 4 parts from the alphabet in `test/format/url-standard.test.ts`. What the lenient reader accepts leads where `new URL` leads for `http` and `https`.
- The ordinary file names in many scripts of `test/facade/upload-ordinary-names.ts`, among them `Invoice  2026.pdf`, Japanese names with U+3000 and Arabic names with U+06DD.
- The names `COM0`, `LPT0`, `CLOCK$` and `con\u0131n$` on windows-2025 and windows-11-arm. Windows says that they are ordinary names (run 51998200929).

## Rulings

All are settled. "Decision" is a number in the owner's list.

1. (Owner, decision 60 and 85) `url.parseLenient` reads a literal `[`, `]`, `|` and `^`.
2. (Owner, decision 61) It refuses a literal colon in the first name of a relative text, with `InvalidEncoding` at position 0. A wrong anchor or endpoint is reported first. `./a:b` and `a%3Ab` are read, so the check comes before the removal of `./`.
3. (Owner, decision 63 and 84) `uploadSegment` refuses U+2800, and every format character (category Cf) that the rule for joiners does not permit. The 13 characters with the property Prepended_Concatenation_Mark, which a font draws, pass anywhere in a name.
4. (Owner, decision 64, 75 and 83) It refuses white space (property White_Space) at the start with `LeadingCharacter`. At the end, or in a run of three or more, it refuses it with the new code `WhiteSpace` and the index of the first character of the run. One or two inside a name pass.
5. (Coordinator) The new rules come after the old ones, so that a name which 1.0.1 refused keeps its failure.
6. (Owner, decision 66) The rule for device names follows real Windows, so it does not change.
7. (Owner, decision 67) `engines` is `>=22`. The tests stay on Node 24.0.0 and 26.6.0, because Node 22.0.0 cannot run TypeScript files. The job `oldest-node` tests the packed library on 22.0.0.
8. (Owner, decision 68) The server rule allows exactly `wsl$`, in any ASCII letter case. `\\?\` and `\\.\` stay refused.
9. (Owner, decision 82) A 1.x version can add a failure code.
10. (Owner, decision 86) `CommonPathFault` and `RefusedText` come from the main entry and the neverthrow entry, with `code`. The internal type that had the second name is now `NameFailure`.
11. (Coordinator) The upload functions of `win32.ts` move to `win32-upload.ts`, because of the limit on lines. `share` stays.
12. (Coordinator) The documents are not part of this task. The coordinator changes the README and `docs` after it.
13. (Owner, decision 65) The Unicode version of the runtime decides which characters are in a category or have a property, so an answer can differ between versions of Node. The README will say so, and a later gate records the answers of each runtime.
14. (Coordinator) `tools/packed-library/answers.mjs` is plain JavaScript that no lint or type check reads, because Node 22.0.0 runs it. It only imports the four entries and calls the checked file. Keep logic out of it.

## Tests to turn green

The patch holds them. Do not change an assertion in them. The counts are from the tests of the patch on the code of 1.0.1.

| File | Fails before | Asserts |
| --- | --- | --- |
| `test/facade/url-lenient-scheme.test.ts`, `test/format/url-scheme.test.ts` | 7 of 7, 2 of 5 | Ruling 2, and the texts beside it that are read |
| `test/facade/url-lenient-whatwg.test.ts`, `test/format/url-standard.test.ts` | 4 of 4, 2 of 2 | Ruling 1, and that an accepted text leads where `URL` leads |
| `test/facade/upload-blank-sweep.test.ts` | 4 of 5 | Ruling 3 for every code point, and white space at the start |
| `test/facade/upload-invisible-format.test.ts` | 4 of 4 | Ruling 3 for U+2800 and U+FFF9 to U+FFFB, on POSIX |
| `test/facade/upload-blank-entries.test.ts` | 4 of 4 | Rulings 3 and 4 in the four entries, on every target and on the path services of three of them |
| `test/facade/upload-white-space.test.ts` | 2 of 3 | Ruling 4. The third test is of names that pass, before and after |
| `test/facade/upload-ordinary-names.test.ts` | 7 of 84 | Which ordinary names pass |
| `test/facade/upload-rule-order.test.ts` | 3 of 4 | Ruling 5 |
| `test/facade/wsl-share.test.ts` | 4 of 5 | Ruling 8 |
| `test/facade/reserved-names-oracle.test.ts` | 0 of 2 | The rule for device names agrees with a second implementation. It guards ruling 6 |
| `tools/gates/engines.test.ts`, `tools/gates/workflow-jobs.test.ts` | 2 of 2, 1 of 2 | Ruling 7, and the keywords |

Existing tests that the patch changes because of the rulings. No other existing test may change.

| File | Ruling | Change |
| --- | --- | --- |
| `test/format/url-grammar.test.ts`, `test/format/url-text.test.ts`, `test/facade/attack-url-paths.ts` | 1, 2 | The four characters are read, and three rows of attacks with a scheme or a colon are refused |
| `test/facade/attack-text-names.ts`, `test/facade/attacks.test.ts`, `test/facade/upload-segment-examples.ts` | 4 | One more attack is refused (97 of 119), and so is a no-break space at the start. Five new rows hold for every target |
| `test/domain/win32-admission.test.ts`, `test/domain/win32-name-oracle.ts`, `test/facade/attack-shares.ts` | 8 | Rows for `wsl$` and the names beside it |
| `tools/gates/adapter-types.test.ts`, `tools/gates/facade-types.test.ts` | 10 | The two types |
| `tools/gates/package.test.ts` | 7 | The answers of the four entries of the packed library |
| `tools/gates/real-windows.test.ts`, `real-windows.fixtures.ts`, `windows-cases.fixtures.ts` | 6 | The probe of names without a folder |
| `tools/gates/bundle-markers.fixtures.ts` | 2 | The name of the new pattern |

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`, `README.md`, `CHANGELOG.md`, `docs` or `bun.lock`. The patch changes `package.json` and `.github/workflows/check.yml`: change nothing more in these two.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries.
- Do not commit, do not use the network, and do not install anything in the project.
- Do not run the speed tests (`tools/gates/*cost*.test.ts`), `bun run check`, which includes them, or `bun run check:windows`. GitHub runs them.
- You may run, as often as you like: `git apply` of the spike, `node --test <files>`, `node_modules/.bin/tsc --noEmit -p <project>` for `.`, `test` and `tools/gates`, `node_modules/.bin/prettier --check .`, `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` for `vendor`, `layers`, `lint`, `gate-lint` and `recursion`, `bun run prose` and `bun run baseline`.
- All tests but the speed tests: `node --test $(find tools/gates -name '*.test.ts' ! -name '*cost*') "test/**/*.test.ts"`. Run it as often as you need, and nothing else at the same time.
- If you correct behavior, add a test and watch it fail first. Do not make deliberate defects to try the tests. The coordinator does that.

## Done when

Your work is complete when every test above passes, no other existing test changed, the commands above exit 0 with at least 1,977 tests and none skipped, and the handoff is written. If a command is denied, quote the denial in the handoff and do not get the same result another way. Then finish the work that does not need that command.

The handoff is your final message. It lists what you changed in the patch and why, the files that you read and left as they were, and each command with its exit code. Work left to the coordinator goes under the heading "For the coordinator". So does a question that this task leaves open, with what the code does now. Neither is a reason to write "Work incomplete". Write those words only if you stopped early.

## For the coordinator

- Before the launch, check that the dependencies are in the worktree and that `bun` is on the PATH.
- Test each round on GitHub with `push-round.sh`, and record the run as the waiver of the check.
- Before the review: compare the answers with 1.0.1 on odd inputs, run `.superpowers/d01/speed.ts` on both, and make the deliberate changes of the spike notes again.
- Changelog: names and texts that 1.0.1 accepted and 1.1.0 refuses, with examples (`12:30`, a name with three spaces in a row).
- Two README sentences are false from the landing on (Node 24, and the characters of `parseLenient`), and the README is in the package. Correct them before anything is packed or released.
- README and `docs`: the sentences in `.superpowers/next/stack/REPORT.md`, after a prose review and the owner's reading.
- Issues to close at the release, if the owner agrees: 24, 25, 31, 33, 34, 35, 37, 38 and 39.

## Task review

A Codex review on 2026-12-26 (`my4y4m2j-2yucas`) ended without findings, because the safety filter of its provider stopped it. It counts as no review. Before that, it wrote that some claims about the tests go further than the tests. The coordinator compared each row with its file, and found one such claim, about "every target", and a gap: no test had the code `WhiteSpace` in an adapter or a path service. Both are corrected above and in the patch.

Claude reviewed the task the same day (`my4zhvb1-g1jkce`) and found nine things, with no blocking defect. It could not run commands, so the coordinator checked each one.

| Finding | Result |
| --- | --- |
| F1, what the review could not run | The coordinator had run it all: the patch applies, and the counts are from runs |
| F2, `answers.mjs` is outside every check | Fixed. The answers are now TypeScript in `tools/gates`. Ruling 14 |
| F3, a comment on `^`, and one without a source | Fixed. Measured: Node 22.15.0 to 22.21.1 leave `^`, and 24.11.1 to 26.7.0 write `%5E` |
| F4, comments out of date in two tests | Fixed |
| F5, the test covered only `http` | Fixed. It now covers `https` too |
| F6, the title of a test | Fixed |
| F7, the Unicode version | Ruling 13. The owner had decided it |
| F8, F9, README sentences and `bun` | Under "For the coordinator" |
