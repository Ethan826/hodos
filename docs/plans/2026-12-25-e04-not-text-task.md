# E04: refuse input that is not text, and let programs export every function

The owner approved both fixes on 2026-12-25 ("You should fix both of these"), and the code `NotAList` later that day. Terms: one Codex review of this task, then at most four paid
launches, of which one may be a correction. Each round is tested on GitHub through a temporary branch, `probe/e04`. The owner approves the launches and the closing of the session.
Landing follows the standing approval for changes that pass on GitHub.

Four skills are in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`. Load them.
`AGENTS.md` names other skills, which are not in this worktree. The coordinator follows those, and you need nothing from them. Read `AGENTS.md`, `docs/code-style.md` and
`docs/architecture.md` first.

## Two problems in 1.0.0-rc.1

**Input that is not text can pass the checks.** TypeScript refuses `posix.directoryFrom([[".."]])`, but a value from `JSON.parse` has the type `any`, so a program can make that call
without an error. It succeeds, and the path renders as `../`. The rules search the input and compare it. JavaScript turns the list `[".."]` into text for a search and not for a
comparison, so the rule against `..` does not see it. Other values, such as `undefined`, throw a `TypeError` from the `safe` functions, which should never throw. No test had such a value.

**A program with `declaration: true` cannot export many functions.** For `export const parse = posix.safeParse`, the compiler has to write the type of `parse` into a declaration file.
It reports TS2883 or TS4023 (TS2742 in TypeScript 5.4) when that type needs a name that Hodos does not export, or the private key `contents`. All four entries have such functions.

## Start from the spike

Run `git apply docs/plans/2026-12-25-e04-not-text-spike.patch`. It has working code for the whole task. On macOS the check passes with it, apart from the speed tests, which run only on
GitHub. Read every line as a reviewer would, against `docs/code-style.md`, `readable-functional-code` and the table below. Correct what falls short, the comments included. If you find
nothing to change, say so in the handoff. That is a complete result.

## Input domain

The functions that read text or a list of texts: `segment`, `uploadSegment`, `extension`, `directoryFrom`, `parse`, `parseLenient` and `win32.share`, with their `safe` forms, in all four
entries. Any JavaScript value can arrive in place of a text or a list. Outside the domain:

- Arguments that are not text: an anchor, an endpoint, a drive letter, a path or a checked name. The library keeps trusting their types.
- An array that runs code of its own when it is read, such as one with a getter at an index, with replaced methods, of a subclass, or behind a `Proxy`. `JSON.parse` never makes one. If
  that code throws, the error reaches the caller. A getter cannot get a bad name accepted, because the library reads each item once and checks what it read. A replaced `map` can. The README
  already says that a program can get around the checks in such ways.

## Rulings

1. (Owner, 2026-12-25) Input that is not text fails with the new code `NotText`, in the safe forms and the throwing ones. A server name that is not text gives the present `InvalidServer`.
2. (Owner, 2026-12-25) `directoryFrom` of a value that is not an array fails with the new code `NotAList`.
3. (Coordinator) Text means `typeof input === "string"`, so a `String` object is refused. A list means `Array.isArray(input)`, so a `Set` and a text are refused. Nothing is converted.
4. (Coordinator) `win32.drive` still trusts its type. The owner was told, and did not ask for a failure.
5. (Coordinator) The new public types are `SafeReader` and `ThrowingReader` in the main entry, and `CommonPathFault`, `RefusedText` and `RelativeDirectory` in the entries for Effect and
   fp-ts. Each one is needed: a test fails without it. Export no other name, because 1.0 cannot take a name back.
6. (Coordinator) The type `Coded` stays private in its file, and the five public accessors in `path.ts` and `segment.ts` do not destructure the private key in their parameters.
7. (Coordinator) A lenient reader checks its input, respells it, and passes the text to the strict reader, which checks again. The second check stays. Without it, the strict reader would
   need a second form that skips the check, and a later change could call the wrong one.
8. (Coordinator) `invalid-upload-segment.ts` becomes `invalid-upload.ts`, because the line that exports from it was over 80 characters. The public failure types move to
   `coded-failure.ts`, because `public-failure.ts` was over 250 lines. The converters stay, because the lint lets only listed files read `_tag`.

## Promises to test

The coordinator made each change in the last column on the spike, one at a time, 26 in all. An assertion failed each time, in the test that the row names. Do not make them again.

| Promise | How the test shows it | Change that makes it fail |
| --- | --- | --- |
| Every function that reads text refuses 20 kinds of value that are not text, with the exact failure. The thrown message lists only the codes | `not-text.test.ts`, "refuses input of the wrong type". Paths are tried with both starts and both ends | The check is left out of names, extensions, servers, the strict readers, or one of the four lenient readers. A `String` object counts as text. The message leaves out a code |
| `directoryFrom` refuses 14 kinds of value that are not arrays | The same test | The check is left out. Anything with a length counts as a list. `instanceof Array` decides |
| A bad text inside a list is reported with its position, holes are counted, and the first fault wins | The same test, with the bad text at positions 0, 1 and 2 | The position is always 0, or always 1 |
| The three adapters give the same failure as the main entry | "adapters refuse it with the same failure" | `NotAList` becomes another tag in the two adapters with tags. The main entry's assertion still passes |
| A function that reads text cannot be added to the main entry without such rows | The tested names are compared with the roles in `attack-roles.ts`, for each target and for the top level. `adapter-exports.test.ts` already lists every name of each adapter | |
| A program can export every function, and what each function that reads text returns: the result, its value, its failure, and the parts of the failure | `declarations.test.ts` compiles such a program against the packed library | One of the new types is not exported. `Coded` is exported. `textOf` destructures the private key |
| The declarations of a program that uses one adapter need no other adapter's library | The same test compiles the declarations in a project that has only its own library | `RelativeDirectory` is left out of one adapter. The declarations then import the other adapter |

If you add a test or change one, watch it fail first for the right reason, on the code before your change, and name the failing assertion in the handoff. If the code is already right, say
so, and the coordinator will make the deliberate change.

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`, `README.md`, `CHANGELOG.md`, `docs`, `.github`, `bun.lock` or `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries. Four existing tests change: `facade-types.test.ts` and `adapter-types.test.ts` list the
  new public names, `win32-types.test.ts` lists the new codes, and `attack-readers.ts` narrows `InvalidText` before it reads `reason`.
- Make no commit and use no network. Install nothing in the project. The package tests install their own tarball offline in a temporary folder, which is allowed.
- Do not run the speed tests (`tools/gates/*cost*.test.ts`) or `bun run check`, which includes them. GitHub runs them.
- You may run, as often as you like: `node --test <files>` for other tests, `node_modules/.bin/tsc --noEmit -p <project>` for `.`, `test` and `tools/gates`,
  `node_modules/.bin/prettier --check .`, `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` for `vendor`, `layers`, `lint`, `gate-lint` and `recursion`,
  `bun run prose`, `bun run baseline` and `git apply` of the spike.
- All tests but the speed tests: `node --test $(find tools/gates -name '*.test.ts' ! -name '*cost*') "test/**/*.test.ts"`

## Done when

Your work is complete when you have read the spike and corrected what falls short, every promise has a test, the commands above pass with at least 1,760 tests and none skipped, and the
handoff is written. If a command is denied, quote the denial in the handoff and do not reach its effect another way. Then finish the work that does not need it.

The handoff is your final message. It lists what you changed from the spike and why, and each command with its exit code. Work left to the coordinator goes under the
heading "For the coordinator", and is no reason to write "Work incomplete". Write those words only if you stopped early.

## For the coordinator

- Test each round on GitHub, on every runner, with the speed tests. Repeat the changes in the table on the final tree.
- Try the final package with TypeScript 5.4.5 as well, the lowest version that the README names.
- Land the README text on failure codes with this task. The owner approved it on 2026-12-25, and a limit of six GitHub jobs at once for one push.
- Record `NotText` and `NotAList` in `docs/research.md`, beside the decision of 2026-12-22 on public errors, which knows only `InvalidName` for a list.
- Then: the Skills trial with the final package, the changelog and pull request 14.

## Task review

Codex reviewed this task and the first spike on 2026-12-25 (my3jz6lq-oydzec) and made ten findings. Nine are taken: F1 and F2 in the text above, F4 in the comments of the spike, F10 in the
table, and F5 to F9 in its tests. F5, F8 and F9 were holes. A position that was always 1 passed, the value of a result was never exported, and every adapter was tried with all three
libraries present. F3 is not taken, and ruling 7 has the reason.
