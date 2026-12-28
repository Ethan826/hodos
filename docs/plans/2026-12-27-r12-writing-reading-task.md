# R12: routes, writing and reading URLs

The second of four sessions for [the design of the typed routes](2026-12-25-routes-design.md), issue 56. The first one, [R11](2026-12-27-r11-conversions-task.md), made the conversions and the descriptions of routes, and they are in the base.

This session makes the functions that write a URL such as `/users/7?page=2` from values, and read it back. Nothing is public yet. The public entry `hodos-path/routes` comes with session 3, with `safeRenderUrl` and the exact type `RouteUrl` of a written URL, and the entries for Effect, neverthrow and fp-ts with session 4.

Read `AGENTS.md`, `docs/code-style.md`, `docs/architecture.md`, the design and the section "Typed routes" of `docs/decisions.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`. `AGENTS.md` lists other skills, which are not in this worktree. The coordinator follows those. Where the design and `docs/decisions.md` differ, `docs/decisions.md` is right, and a ruling below wins over both.

## Start from the spike

Run `git apply docs/plans/2026-12-27-r12-writing-reading-spike.patch`. It has all the code and tests of this session, 2,200 added lines in 32 files:

| File | Content |
| --- | --- |
| `src/format/route-render.ts`, `route-values.ts` | Writes a URL, and checks the values that a program passes |
| `src/format/route-parse.ts`, `route-path.ts`, `route-mismatch.ts` | The exact and the lenient reader, the path, and where a URL stops matching |
| `src/format/query-text.ts`, `query-values.ts`, `query-encoding.ts`, and an addition to `url-encoding.ts` | The query: its pairs, its values and its escapes |
| `src/format/route-pattern.ts` | The pattern for a router, such as `/users/:user_id` |
| `src/format/invalid-route-values.ts`, `route-entries.ts` | The failures, and values by name |
| `test/format/route-render`, `route-parse`, `route-oracle`, `route-laws` and `conversion-reading` (`.test.ts`) | The tests of writing and reading |
| `test/format/conversions-in-routes`, `pair-in-routes`, `transform-in-routes` and `route-wrong-kinds-in-routes` (`.test.ts`) | The tests of session 1 that need a whole URL |
| `src/domain/conversion.ts`, `list.ts`, `result.ts`, `route.ts`, `route-names.ts`, `segment-rules.ts`, `src/format/conversion.ts`, `conversion-text.ts`, `conversions.ts`, `pair.ts` and `test/format/route.test.ts` | Small corrections from the last review of session 1: clearer comments, named steps, the order in a file, and `splitText`, which no longer uses the place -1 |

Read every line as a strict reviewer would, against `docs/code-style.md`, the four skills and the rulings, and correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is.

Keep the names and types of the exported functions. The later sessions are written against them. If one has to change, say why in the handoff.

## Input domain

Outside the domain: a revoked `Proxy`, a `Proxy` whose traps lie, an object whose getter throws, and an exception from a program's own conversion, which reaches the caller.

| Argument | Right | Anything else gives |
| --- | --- | --- |
| The route | A route of this copy of Hodos | `NotARoute`, before the other argument is looked at |
| The values for writing | A plain object with only `path` and `query`, each a plain object or absent | `InvalidValues` with the `part` |
| A name in the values | One that the route declares | `UndeclaredValue` with `part` and `position` |
| A value | What its conversion takes. `undefined` means absent | `InvalidPathValue`, or `InvalidQuery` with every fault of the query |
| A value for a list | A list with an item at every index and no named property | `UnwritableValue`, before the list is walked |
| The URL for reading | A text with a path and a query, and no server or `#` | The first failure in the order of ruling 1 |

## Rulings

All are settled. The numbers after "Owner" are those of the owner's list of decisions, which is not in this worktree.

1. (Owner, the design) Both readers report the first failure in this order: `NotText`, `Fragment`, `ControlCharacter`, `InvalidPath`, `NoMatch`, `InvalidPathValue`, `InvalidEncoding`, `InvalidQuery`. The exact reader adds `UnknownParameter` and then `OtherSpelling`.
2. (Owner, 132) `NoMatch` has `problem` and, but for `"trailingSlash"`, `position`, counted from 0. The first name that differs wins over the length, and the length over the slash. No conversion runs before the names match. The failure has no text of the URL and no name of the route.
3. (Owner, 127) `UndeclaredValue` has the position of the name and never the name. (Coordinator) The position counts the names as `Reflect.ownKeys` lists them, as for a description: whole numbers such as `"2"` first, then other names in the order in which they were added, then symbols.
4. (Owner, 59) The lenient reader reads a missing required list as empty. The exact reader refuses that URL with `OtherSpelling`. An optional list keeps absent and empty apart.
5. (Owner, the design) `tag=` is the empty list, so an item cannot be an empty text. `tag=&tag=` has an empty item and is refused.
6. (Owner, the design) A value is written, read and written again, and refused if the two texts differ.
7. (Coordinator) A list has one fault, the first, with its position.
8. (Coordinator) `patternOf` refuses a fixed name with a character that routers write in different ways, with `NoCommonPattern`.
9. (Coordinator) Private data stays behind a symbol that is not exported, as in session 1. Do not replace it with a class.
10. (Coordinator) A parameter with an extra key, such as `{ name: "id", as: integer, note: 1 }`, is accepted for now. The owner decides this before the routes are public. Do not change it here, and it is no finding.
11. (Coordinator) The tests of the types, the public failures with a `code`, the attack table and the growth tests come with session 3. Their absence here is no finding.

## Tests to turn green

The patch has them. If an assertion is too weak, you may make it stricter: name the fault that it lets through, show that the stricter test fails with that fault, and list it in the handoff. Never make an assertion looser.

| File | Must fail for |
| --- | --- |
| `route-parse.test.ts` | An exact reader that takes another spelling or an unknown parameter, a wrong order of failures, a control character such as U+007F that is taken, a wrong index or position, a wrong choice between two mismatches of one URL, a conversion that runs before the names match |
| `route-render.test.ts` | An undeclared value that disappears, a list whose items are read before it is refused as a whole, a missing escape, a getter that is read twice |
| `route-oracle.test.ts` | A query that is read in another way than `URLSearchParams` reads it, or a path in another way than the rules for names |
| `route-laws.test.ts` | A joined route that writes something else than its two parts |
| The four files that end in `-in-routes.test.ts`, and `conversion-reading.test.ts` | A value that does not survive a URL, or a wrong value that makes a function throw |

## Rules

- Change only the files of the table. A new test goes into one of its test files, also for a helper of Domain. Do not change `README.md`, `CHANGELOG.md`, `docs`, `.github`, `package.json`, `tools/vendor`, `.claude/skills` or `AGENTS.md`. No other existing test may change.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries.
- Do not commit, do not use the network, and do not install anything in the project.
- Do not run the speed tests (`tools/gates/*cost*.test.ts`), `bun run check`, which includes them, or `bun run check:windows`. GitHub runs them.
- You may run, as often as you like: `git apply` of the spike, `node --test <files>`, `node_modules/.bin/tsc --noEmit -p <project>` for `.`, `test` and `tools/gates`, `node_modules/.bin/prettier --check .`, `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` for `vendor`, `layers`, `lint`, `gate-lint` and `recursion`, `bun run prose` and `bun run baseline`.
- All tests but the speed tests: `node --import ./tools/gates/property-seed.ts --test $(find tools/gates -name '*.test.ts' ! -name '*cost*') "test/**/*.test.ts"`. Run nothing else at the same time.
- Before you give `node --test` a pattern, check that it matches a file. Without a file, Node runs every test, the speed tests included.
- If you correct behavior, add a test and watch it fail before the correction. Apart from that, make no deliberate defects. The coordinator plants them after your work.
- On macOS, `tools/gates/disk-names.test.ts` fails in your sandbox with `EPERM` for the name with U+0378. This is expected. Report it in one line, and do not change the test.

## Done when

Your work is complete when every test above passes, the commands above exit 0 with no test skipped, apart from the disk test that the rules name, and the handoff is written. If a command is denied, quote the denial in the handoff and do not get the same result another way. Then finish the work that does not need that command.

The handoff is your final message. It lists what you changed in the patch and why, every file that you read in full, every changed file that you did not read in full, and each command with its exit code. Work left to the coordinator goes under the heading "For the coordinator", and so does a question that this task leaves open, with what the code does now. Neither is a reason to write "Work incomplete", and neither is the disk test. Write those words only if you stopped early.

## For the reviewer, not the implementer

Open every path under "Changed paths" of your brief and read it in full, the tests included. In your reply, list each changed path that you did not read in full, or say that there is none. If there is one, write the line `Review incomplete: <reason>`, as the last part of your brief describes.

## For the coordinator, not the implementer

- After each review, run `coverage.py` on its log and compare the result with the reviewer's own list.
- After each launch that changes files: read the whole difference, run `defects-2.py` (29 defects, all caught in the spike), put the files under the code of sessions 3 and 4 and run their tests, and a round on GitHub.
- The commit stays local until all four sessions are done.

## Task review

Claude reviewed the first version of this task and its spike on 2026-12-27 (my6l1x3s-6j1g0q), with five findings. The coordinator checked each.

| Finding | Answer |
| --- | --- |
| F1, no URL with two mismatches is tested | Corrected, with six rows. Four planted defects of this kind are caught |
| F2, nothing shows that a refused list is not walked | Corrected. A getter counts its reads |
| F3, the position of an undeclared value is not defined | Ruling 3 |
| F4, no session is named for `safeRenderUrl` | Session 3 |
| F5, two sections are not for the implementer | Their headings say so |
