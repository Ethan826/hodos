# D03: values of the wrong kind, attack tables and the speed gate, for 1.1.0

The owner approved the plan of two sessions on 2026-12-26 and has not approved terms for this one yet. The coordinator proposes one Codex review of this task and at most four paid launches (implement, review, correct, review), with rounds on GitHub through `probe/d03`. It opens after D02 has landed.

Read `AGENTS.md`, `docs/code-style.md` and `docs/architecture.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`. `AGENTS.md` lists other skills, which are not in this worktree. The coordinator follows those.

## What is wrong, or missing

TypeScript refuses all of these calls but the ones with a hole and with `structuredClone`. The others come from untyped code, a cast, or a value of type `any`.

| Issue | Call on 1.0.1 | Answer today | Answer wanted |
| --- | --- | --- | --- |
| 20 | `win32.render(posixPath)` | `\a\`, a wrong text | It throws `NotAPath`, with the expected target |
| 20 | `posix.render(structuredClone(path))` | A `TypeError` of JavaScript | It throws `NotAPath` |
| 21 | `posix.file(7)` | A path | It throws `NotAName` |
| 21 | `win32.drive("c")` | A path that `win32.parse` refuses | It throws `InvalidRoot` |
| 21 | `posix.directory(new Array(3))` | The empty directory | It throws `NotAList` |
| 22 | `console.log(path)` | `{ Symbol(hodos/Path): ... }` | The target, anchor, root, endpoint and names |
| 23 | `posix.safeParse("secret", "file", "a")` | `WrongAnchor` with `expected: "secret"` | `WrongAnchor` without `expected`, because no failure repeats the caller's text |
| 27, 28 | The attack tables lack attacks from 37 published advisories. No test covers the archive recipe | | Rows for them, and a test |
| none | A slow `append` passes every gate | | A gate for the speed of eleven common calls |

"Throws `X`" means a plain `Error` whose `cause` has the code `X`. In the safe forms and the adapters the failure is a value.

## Start from the spike

Run `git apply docs/plans/2026-12-26-d03-values-and-gates-spike.patch`. It holds all the code and all the tests of this task. The coordinator made it again on the landed D02, with one change by hand: `url-lenient.ts` gives `expectedEnd` in one place. On GitHub, its tree passed all eight jobs on 2026-12-26 (run 52026181146).

Your work is to read every line of the patch as a strict reviewer would, against `docs/code-style.md`, the four skills and the rulings below, and to correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is. Do not rewrite code only to have changed something.

## Input domain

The rows hold for every target and path service, and for every entry that has the function.

| Function | Argument | A right value | Another kind of value |
| --- | --- | --- | --- |
| `render`, `rootOf`, `fromWin32` | the path | a path of the target | `NotAPath`. `expected` is present when the value is a path of another kind |
| `render` and `safeRender` of a path service | the path | a native path | `NotAPath`, beside today's `InvalidRoot` for a root of the other system |
| `append`, in both call styles | the base, the child | a directory, and a relative path of the same target | `NotAPath` |
| `equals`, `EqPath` | both paths | two paths of one target | `NotAPath` |
| `targetOf`, `anchorOf`, `endpointOf`, `segmentsOf` | the path | any path | `NotAPath` |
| `textOf` | the name | any name | `NotAName` |
| `file` | the name | a name of the target | `NotAName` |
| `directory` | the list | an array without holes, of names of the target. Properties beside the items are ignored | `NotAList` for anything but a list, and for a hole. `NotAName` with `position` for an item |
| `withExtension` | the extension, the name | an extension, and a name of the target | `NotAnExtension`, then `NotAName`, both when the name arrives |
| `win32.drive` | the letter | one capital ASCII letter, as a text | `InvalidRoot` |
| `MonoidDirectory`, `ReducerAppend` | the directories | relative directories of the target | `NotAPath` |
| every reader | the anchor, the endpoint | one of the right words | `WrongAnchor` or `WrongEndpoint`, without `expected` |

Outside the domain, as in 1.0: an array or object that runs code of its own when it is read, such as one behind a `Proxy`, and a path forged with the private symbol, which reflection can find.

## Real inputs

- The values in `test/facade/wrong-kinds.ts`: 22 values that no function takes, such as `null`, a number or a copy by `structuredClone`. The file also has 16 paths, one of each kind.
- The attack texts of 36 CVE records and one GitHub advisory. On 2026-12-26 the coordinator opened each record, and the full advisory where the record is short.
- Zip entries such as `img/logo.png` and `img/`, read with `posixPaths` and written with both services.

## Rulings

All are settled. "Decision" is a number in the owner's list.

1. (Owner, decision 55 and 56) The new codes are `NotAPath`, `NotAName` and `NotAnExtension`. A real path of another target, anchor or endpoint also gives `NotAPath`, and `expected` names what the function takes. `win32.drive` gives `InvalidRoot`.
2. (Owner, decision 57 and 88) `console.log` shows the target, anchor, root, endpoint and names of a path. The coordinator's rule for a name is its target and text. The method is on a shared, frozen prototype and is no property of the value.
3. (Owner, decision 87) `String(path)` and `JSON.stringify(path)` do not throw.
4. (Owner, decision 69) `directory` refuses a list with a hole, as `directoryFrom` does. 1.0 skipped holes. The time depends on the items that exist and not on the length.
5. (Owner, decision 77) `WrongAnchor` and `WrongEndpoint` have no `expected` when the caller's word is not a right one. The public type does not say so, because TypeScript refuses such a call.
6. (Owner, decision 82) A 1.x version can add a failure code, so `UnwritablePath` includes `NotAPath`.
7. (Coordinator) `checkNames` copies the list once, checks the copy and gives it back, so the names that it checked are the names that are used. `directory` in Domain has no check of its own and trusts its caller.
8. (Coordinator) `directory`, `file`, `withExtension` and `win32.drive` get no safe form in this task.
9. (Coordinator) The functions without a safe form are in one `-checked` file for each target, which the main, Effect and fp-ts entries share.
10. (Owner, decision 89) The limits of the speed gate are settled: the usual ratios in `call-cost-calls.fixtures.ts`, a failure at 2.5 times those, and 6 passes over its list for `directory`. That each path is checked makes `append` about 1.6 times as slow as in 1.0.1, which the owner accepted.
11. (Coordinator) The documents are not part of this task. The coordinator changes `docs/examples.md`, the README and the other pages after it.

## Tests to turn green

The patch holds them. Do not change an assertion in them. The counts are from the tests of the patch on the spike of D02.

| File | Fails before | Asserts |
| --- | --- | --- |
| `test/facade/wrong-kinds-of-path.test.ts`, `wrong-path-values.test.ts` | 21 of 26, 8 of 8 | Ruling 1 for paths. The functions without a safe form are called in the main entry, and `test/facade/adapter-exports.test.ts` shows that the adapters export the same ones. The `render` of a path service is called in every entry |
| `test/facade/wrong-kinds-of-name.test.ts`, `wrong-name-values.test.ts` | 21 of 25, 8 of 8 | Ruling 1 for names and extensions, and ruling 4 and 7 |
| `test/facade/wrong-kinds-in-instances.test.ts` | 2 of 2 | The monoid and the reducer |
| `test/facade/drive-letters.test.ts` | 27 of 27 | `win32.drive` for right and wrong letters |
| `test/facade/wrong-words.test.ts`, `anchor-word-echo.test.ts` | 10 of 15, 2 of 2 | Ruling 5 |
| `tools/gates/shown-paths.test.ts` | 4 of 5 | Ruling 2 |
| `test/facade/attack-advisories.test.ts`, `archive-entries.test.ts`, `tools/gates/attack-containment.test.ts` | 0 of 1, 0 of 14, 0 of 3 | New guards. No attack text leads out of its folder |
| `tools/gates/append-time.test.ts`, `list-passes.test.ts`, `time-ratio.test.ts` | 0 of 1, 0 of 25, 0 of 6 | New guards of speed, by a count and by arithmetic |
| `tools/gates/call-cost.test.ts` | GitHub only | The ratios of ruling 10 |

Existing tests that the patch changes because of the rulings. No other existing test may change.

| File | Ruling | Change |
| --- | --- | --- |
| `test/domain/constructors.test.ts` | 4, 7 | The test that `directory` skips holes goes, and so do three lines that delete an item |
| `test/domain/win32-total.test.ts` | 4, 7 | The list of 200,000 places goes to `checkNames`, which gives `NotAList` |
| `tools/gates/sparse-list-time.test.ts`, `win32-cost.fixtures.ts` | 4 | `directory` refuses the list |
| `tools/gates/native-types.test.ts` | 6 | The type `UnwritablePath` |
| `tools/gates/tree-shaking.test.ts`, `bundle-members.fixtures.ts` | 1 | `append` knows the words for a directory, and `win32.drive` keeps its check |
| `test/facade/attack-*.ts` (tables), `upload-segment-examples.ts` | none | New rows and the numbers of advisories. No answer changes |

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`, `README.md`, `CHANGELOG.md`, `docs`, `.github`, `bun.lock` or `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries.
- Do not commit, do not use the network, and do not install anything in the project.
- Do not run the speed tests (`tools/gates/*cost*.test.ts`), `bun run check`, which includes them, or `bun run check:windows`. GitHub runs them.
- You may run, as often as you like: `git apply` of the spike, `node --test <files>`, `node_modules/.bin/tsc --noEmit -p <project>` for `.`, `test` and `tools/gates`, `node_modules/.bin/prettier --check .`, `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` for `vendor`, `layers`, `lint`, `gate-lint` and `recursion`, `bun run prose` and `bun run baseline`.
- All tests but the speed tests: `node --test $(find tools/gates -name '*.test.ts' ! -name '*cost*') "test/**/*.test.ts"`. Run it as often as you need, and nothing else at the same time.
- When you change what a function does, search `tools/gates` for fixtures that call it, those of the speed tests included, and run the workload once at a small size, such as `node tools/gates/win32-cost.fixtures.ts holes 128 1`.
- If you correct behavior, add a test and watch it fail first. Do not make deliberate defects to try the tests. The coordinator does that.

## Done when

Your work is complete when every test above passes, no other existing test changed, the commands above exit 0 with at least 2,185 tests and none skipped, and the handoff is written. If a command is denied, quote the denial in the handoff and do not get the same result another way. Then finish the work that does not need that command.

The handoff is your final message. It lists what you changed in the patch and why, the files that you read and left as they were, and each command with its exit code. Work left to the coordinator goes under the heading "For the coordinator". So does a question that this task leaves open, with what the code does now. Neither is a reason to write "Work incomplete". Write those words only if you stopped early.

## For the coordinator

- Before the launch, check that the dependencies are in the worktree, that `bun` is on the PATH, and that the patch applies.
- Test each round on GitHub with `push-round.sh`, and record the run as the waiver of the check.
- Before the review: compare the answers with 1.0.1 on odd inputs, run `.superpowers/d01/speed.ts` on both, and make the deliberate changes of the spike notes again.
- Changelog: `equals` for paths of two targets, which gave `false` and now throws, `directory` with a hole, the new codes, the type `UnwritablePath`, and `win32.drive`.
- `docs/examples.md`: the new archive recipe is in commit d673662 of the stack. Its three new sentences need a prose review.
- Issues to close at the release, if the owner agrees: 20, 21, 23, 27 and 28. Issue 22 is answered by rulings 2 and 3.
