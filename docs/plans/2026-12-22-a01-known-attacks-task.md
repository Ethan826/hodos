# A01: the known path attacks are in the test suite

Status: draft of 2026-12-22, revised after the attack table was completed, and again after the tests of each rule moved to `test/<layer>`. The owner asked for it: "We should ensure the known attacks are part of the test suite." It runs after W01 and L01, so that it runs on Windows and Linux as well. Terms: at most six paid launches after the task review, and at most two corrections. The owner reads the change to `src` before the first paid review.

Read `AGENTS.md`, `docs/code-style.md` and `docs/architecture.md` first. Load the skills `readable-functional-code` (with its `typescript.md`), `test-first` and `exact-and-total` from `.claude/skills`.

## Problem

The suite tests the rules: which characters, names and roots each target refuses. It does not name the attacks that those rules stop. A rule could be relaxed for a good reason and reopen an attack, and no test would say which one.

A recording of every call that the existing tests make shows how much is missing. Of 277 attack texts, 11 reach every function that they should, 35 reach some of them, and 231 reach none.

## Task

Add one table of attacks to `test/facade`, and tests that run each row against every public function that reads its kind of text. Change `src` only as ruling 6 says.

The candidate is complete. It is the git tree `b8ab195d5146e8a711cb47c3a583bbb7464bb6ed` in this repository, made on c86fb33. In the worktree this command applies it, and changes only `src` and `test`:

```sh
git diff --binary c86fb33 b8ab195d5146e8a711cb47c3a583bbb7464bb6ed -- src test | git apply
```

`git show b8ab195d5146e8a711cb47c3a583bbb7464bb6ed:test/facade/attacks.ts` reads one file of it. The mutants run on it are in [the mutant record](2026-12-22-a01-mutants.md). Without the change to `src`, exactly one test of `attacks.test.ts` fails. The implementer reads the candidate as their own work and may improve it, but may not drop a row or change an answer without a ruling (F1).

| File in `test/facade` | What it holds |
| --- | --- |
| `attacks.ts` | the table, as data. Facade tests and `tools` may import it. The layer gate forbids it to the tests of lower layers (F4) |
| `attack-types.ts` | the types of a row and of an answer |
| `attack-families.ts` | the 41 families, each with its weakness number and source |
| `attack-reasons.ts` | why a text is accepted, and what protects the caller |
| `attack-answers.ts` | short names for the exact failures |
| `attack-names.ts`, `attack-text-names.ts` | 119 names, each with an answer for all three targets |
| `attack-posix-paths.ts`, `attack-win32-paths.ts`, `attack-url-paths.ts` | 128 paths, each with an answer for both readers |
| `attack-shares.ts` | 30 Windows servers and shares |
| `attack-readers.ts` | the only file that calls the library |
| `attack-cases.ts` | every function on every row |
| `attacks.test.ts` | one test for each family and verdict, and the tests of the table itself |
| `attack-context.test.ts` | the tests of rulings 3 and 9 |

The coordinator also holds the same rows as a document for a person, with sources, reasons and the relaxed rules. It is not part of this task.

## Rulings

1. (Coordinator) A row that is accepted states why, and what protects the caller instead. An accepted row is not a passing defense, and its test title says "accepts".
2. (Coordinator) The answers are written by hand, and not taken from a run. Where a run differs from a hand-written answer, it is a question.
3. (Coordinator) `url.render` can change the spelling of a name or path. A test therefore checks that both readers read the written text back as the same names. It also checks that standard `URL` keeps the origin and the folder.
4. (Coordinator) A family that a library with no disk access cannot stop is listed in the README with what to do about it. The list is below, under "What no row can stop".
5. (Coordinator) The table is data. The test on real Windows (issue 4), which will be in `tools`, and the facade tests of the stricter check for names from strangers use the same rows.
6. (Owner, 2026-12-22) `IPC$` is refused as a share name in any mix of ASCII letter case, as `pipe` and `mailslot` are, and with the same failure. This is the one change to `src` in this task. `IPC$` stays legal as the name of a file or directory.
7. (Owner, 2026-12-22) 1.0 has a public function that tells a drive from a share, and for a share names its server. It is made with the public API task, and not here.
8. (Owner, 2026-12-22) 1.0 has a stricter check for names from strangers, which a caller chooses. It has its own task after this one and uses this table.
9. (Drafter, corrected after the task review) A file path of the table that is refused for its root or for a name, as the table asks for it, is refused by the same reader for every other start and end too. This holds for the rows of the table and is not a promise about every text. The lenient readers close a path for the caller, so POSIX `.` and Windows `\\server\docs` are refused as files and accepted as directories, by an earlier decision. No such text is a row (F3). A URL reader does not change a text to suit the end, and such a test could never fail there.
10. (Drafter) A throw is recorded as an outcome. The first draft let it escape, and three relaxed rules then stopped the whole file, and no message said which attack.
11. (Drafter) `attack-readers.ts` lists every public export with the kind of text it reads. `segment`, `directoryFrom`, `parse` and `parseLenient` of each target and `win32.share` read text. `win32.drive` does not, because its type admits one of 26 letters (F7). The type check and a test both fail when an export is missing from the list. The later rename of `parse` and `safeParse` changes this file only.
12. (Coordinator) The README warns that `posix.parseLenient` reads `./-rf` as `-rf`, which a command can take for an option. The behavior does not change.

## The change to `src`

In `src/domain/start.ts`, the pattern `channel` gains a third name, `[iI][pP][cC]\$`, in the style of the two that are there. The declaration wraps to stay within 80 characters (F8). Its comment and the comment of `share` in `src/domain/win32.ts` name `IPC$` and link <https://support.microsoft.com/help/3034016>. The coordinator opened that page on 2026-12-23. It says that the share "exists to allow for subsequent named pipe connections to the server" (F2).

Existing tests need the third name as well (F9): the list in `shareFault` in `test/domain/win32-name-oracle.ts`, the loop over channel names and the list of shares in `test/domain/win32-admission.test.ts`, the examples in `test/domain/win32-share.test.ts`, and the texts in `test/format/win32-grammar.test.ts`. They include `IPC`, `IPC$1` and `IPC$.txt`, which stay legal shares.

Write the tests first. Before the change, exactly one test of `attacks.test.ts` fails, "refuses: message channels as shares".

## What no row can stop

A library that never touches a disk cannot stop these. The README should list them.

| Danger | What to do | Source |
| --- | --- | --- |
| A link that leads out of the folder | open the file in a way that refuses links, or open it first and check where the open file is. Resolving the path and checking it before opening leaves time for a change (F5) | <https://cwe.mitre.org/data/definitions/59.html> |
| A file exchanged between the check and the use | open once, and check the open file | <https://cwe.mitre.org/data/definitions/367.html> |
| Dangerous contents in a file with a good name | check the contents, and store uploads where nothing runs them | <https://cwe.mitre.org/data/definitions/434.html> |
| A program found through a search path | start programs by their full path | <https://cwe.mitre.org/data/definitions/427.html> |
| A command built from text | pass arguments as a list | <https://cwe.mitre.org/data/definitions/78.html> |
| A server that decodes a URL twice | test the whole chain with the rows on double encoding | <https://cwe.mitre.org/data/definitions/174.html> |
| Two names that a file system joins | create files so that an existing one is an error | <https://cwe.mitre.org/data/definitions/178.html> |

## Done when

- The check passes on macOS, and on the five runners of L01.
- Every mutant of the record fails an assertion on the final tree, run by the coordinator: the relaxed rule of each refused family, the rules made too strict, a reader left out or not listed, `url.render` without escapes, and a fault in the table itself (F6). A test that a session adds or changes gets its own mutant.
- Every public function that reads text is run on every row of its kind, and a new one that is not makes a test fail.
- The README names what no row can stop, and has the warning of ruling 12.

## Not in this task

- The rename of the readers, the function that tells a drive from a share, the Effect adapters and the stricter check.
- Any other change to what ordinary admission accepts.

## Task review

Codex reviewed this task on c86fb33 (mxznu9qh-lharoh) with nine findings: F1, F3, F5 and F6 major, the others minor. All are settled above, where each is named.
