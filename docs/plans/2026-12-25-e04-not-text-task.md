# E04: refuse input that is not text, and let programs export every function

The owner approved both fixes on 2026-12-25 ("You should fix both of these"), and the code `NotAList` later that day. Terms: one Codex review of this task, then at most four paid
launches, of which one may be a correction. Each round is tested on GitHub through a temporary branch, `probe/e04`. The owner approves the launches and the closing of the session.
Landing follows the standing approval for changes that pass on GitHub.

`AGENTS.md` names skills that are not in this worktree. Load `readable-functional-code` (with its `typescript.md`), `test-first`,
`exact-and-total` and `decision-core-architecture`, and leave the rest to the coordinator. Read `AGENTS.md`, `docs/code-style.md` and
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
entries. Any JavaScript value can arrive in place of a text or a list. Outside the domain: arguments that are not text (an anchor, an endpoint, a drive letter, a path or a checked name), an
array whose own methods were replaced, and a `Proxy`. The library keeps trusting their types.

## Rulings

1. (Owner, 2026-12-25) Input that is not text fails with the new code `NotText`, in the safe forms and the throwing ones. A server name that is not text gives the present `InvalidServer`.
2. (Owner, 2026-12-25) `directoryFrom` of a value that is not an array fails with the new code `NotAList`.
3. (Coordinator) Text means `typeof input === "string"`, so a `String` object is refused. A list means `Array.isArray(input)`, so a `Set` and a text are refused. Nothing is converted.
4. (Coordinator) `win32.drive` still trusts its type. The owner was told, and did not ask for a failure.
5. (Coordinator) The new public types are `SafeReader` and `ThrowingReader` in the main entry, and `CommonPathFault`, `RefusedText` and `RelativeDirectory` in the entries for Effect and
   fp-ts. Each one is needed: a test fails without it. Export no other name, because 1.0 cannot take a name back.
6. (Coordinator) The type `Coded` stays private in its file, and the five public accessors in `path.ts` and `segment.ts` do not destructure the private key in their parameters.
7. (Coordinator) `invalid-upload-segment.ts` becomes `invalid-upload.ts`, because the line that exports from it was over 80 characters. The public failure types move to
   `coded-failure.ts`, because `public-failure.ts` was over 250 lines. The converters stay, because the lint lets only listed files read `_tag`.

## Promises to test

The coordinator made each change in the last column on the spike, one at a time, and a test failed each time. Do not make them again.

| Promise | How the test shows it | Change that makes it fail |
| --- | --- | --- |
| Every function that reads text refuses 20 kinds of value that are not text, with the exact failure | `not-text.test.ts`, in the safe and the throwing form | The check is left out of names, extensions, servers, the strict readers, or one of the four lenient readers. A `String` object counts as text |
| `directoryFrom` refuses 13 kinds of value that are not arrays | The same | The check is left out. Anything with a length counts as a list |
| A bad text inside a list is reported with its position | The same | The position is always 0 |
| The three adapters give the same failure as the main entry | The same, for each value | `NotAList` becomes another code in the main entry |
| A function that reads text cannot be added without such rows | The tested names are compared with the roles in `attack-roles.ts` | |
| A program can export every function, what it returns, and each part of its failure | `declarations.test.ts` compiles such a program against the packed library | One of the new types is not exported. `Coded` is exported. `textOf` destructures the private key |
| The declarations of a program that uses one adapter never name another adapter | The same test reads the declarations | `RelativeDirectory` is left out of one adapter |

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`, `README.md`, `CHANGELOG.md`, `docs`, `.github`, `bun.lock` or `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries. Existing tests change only where they list the public names and failure codes, and where
  `attack-readers.ts` narrows the failure.
- Make no commit and use no network. Install nothing in the project. The package tests install their own tarball offline in a temporary folder, which is allowed.
- Do not run the speed tests (`tools/gates/*cost*.test.ts`) or `bun run check`, which includes them. GitHub runs them.
- You may run, as often as you like: `node --test <files>` for other tests, `node_modules/.bin/tsc --noEmit -p <project>` for `.`, `test` and `tools/gates`,
  `node_modules/.bin/prettier --check .`, `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` for `vendor`, `layers`, `lint`, `gate-lint` and `recursion`,
  `bun run prose`, `bun run baseline` and `git apply` of the spike.
- All tests but the speed tests: `node --test $(find tools/gates -name '*.test.ts' ! -name '*cost*') "test/**/*.test.ts"`

## Done when

Your work is complete when you have read the spike and corrected what falls short, every promise has a test, the commands above pass with at least 1,759 tests and none skipped, and the
handoff is written. If a command is refused, report it and go on.

The handoff is your final message. It lists what you changed from the spike and why, and each command with its exit code. Work left to the coordinator goes under the
heading "For the coordinator", and is no reason to write "Work incomplete". Write those words only if you stopped early.

## For the coordinator

- Test each round on GitHub, on every runner, with the speed tests. Repeat the changes in the table on the final tree.
- Try the final package with TypeScript 5.4.5 as well, the lowest version that the README names.
- Land the README text on failure codes with this task, once the owner has seen it.
- Then: the Skills trial with the final package, the changelog and pull request 14.
