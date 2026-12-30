# R15: routes, the entries for Effect, neverthrow and fp-ts, and the package

The last session for [the design of the typed routes](2026-12-25-routes-design.md), issues 56 and 57. [R14](2026-12-27-r14-url-type-and-gates-task.md) finished the functions of `hodos-path/routes`, and they are in the base.

This session makes `hodos-path/effect/routes`, `hodos-path/neverthrow/routes` and `hodos-path/fp-ts/routes`, whose readers and writers return the result type of that library. It puts all four entries for routes into `package.json`, and the gates of the package check all eight entries together.

Read `AGENTS.md`, `docs/code-style.md`, `docs/architecture.md`, the design and the section "Typed routes" of `docs/decisions.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`. `AGENTS.md` lists other skills, which are not in this worktree. The coordinator follows those. Where the design and `docs/decisions.md` differ, `docs/decisions.md` is right, and a ruling below wins over both.

## Start from the spike

Run `git apply docs/plans/2026-12-28-r15-adapters-spike.patch`. It has all the code and tests of this session, 2,427 added lines in 38 files:

| File | Content |
| --- | --- |
| `reading.ts` in `src/facade/effect/routes`, `neverthrow/routes` and `fp-ts/routes` | The two readers and the two writers, with the result of the library |
| `index.ts` in the same three folders | The exports of the entry |
| `src/facade/routes/for-adapters.ts` | What the three entries share with the main one |
| `src/facade/routes/named-types.ts` | One more type for the declarations of a program (ruling 7) |
| `src/facade/tagged-routes.ts`, `src/format/tagged-route-failure.ts` | The failures of Effect and fp-ts, which have a `_tag`, and their `describeFailure` |
| `package.json`, `tsconfig.build.json` | The four entries |
| `test/facade/route-adapters.test.ts`, `route-adapter-results.ts`, `route-adapter-exports.test.ts` | Each function of an entry, compared with the main entry |
| `test/facade/route-servers.test.ts`, `route-server.ts` and the three files `route-server-*.ts` | A small server with each library |
| `tools/gates/route-adapter-types.test.ts`, `route-adapter-bundles.test.ts`, `route-comments.test.ts`, `route-entry-types.test.ts` | What an entry exports, with which types, what a bundle of it holds, and which names its comments use |
| `tools/gates/package.test.ts`, `package.fixtures.ts`, `declarations.test.ts`, `route-expressions.fixtures.ts`, `adapter-consumers.fixtures.ts`, `packed-answers.fixtures.ts`, `tools/packed-library/answers.mjs` | The installed package, with all its entries |
| `tools/gates/untyped-matrix.test.ts`, `untyped-routes.fixtures.ts`, `untyped-route-parameters.fixtures.ts`, `untyped-values.fixtures.ts` | Every function of every entry with values of another kind |
| `tools/gates/route-url-sweep.test.ts` | The point of the last review of R14: routes whose query was left out or dropped |
| `tools/gates/random-run.test.ts`, `random-run.fixtures.ts` | The run with random cases has the tests of the routes |

Read every line as a strict reviewer would, against `docs/code-style.md`, the four skills and the rulings, and correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is.

Keep the names and types of the exported functions. If one has to change, say why in the handoff.

## Input domain

Outside the domain: a revoked `Proxy`, a `Proxy` whose traps lie, an object whose getter throws, and an exception from a program's own functions, which reaches the caller.

| Function | For a value of another kind |
| --- | --- |
| `parse`, `parseLenient`, `render`, `renderUrl` | A failure in the result of the library, never a throw |
| `route`, `append`, `pattern`, `withTrailingSlash`, `withoutQuery`, `parts`, `conversionFaults` | Throws a plain `Error`, whose `cause` has a `code` in every entry |
| `describeFailure` | A sentence that says that it is no failure of this version, for something that is not an object or has an unknown `_tag` or `code`. An object with a known one and wrong fields is outside the domain |

## Rulings

All are settled. The numbers after "Owner" are those of the owner's list of decisions, which is not in this worktree.

1. (Owner, 127) `route`, `append` and `pattern` throw in these entries too.
2. (Owner, 70 and 172) The functions have the names of the main entry without `safe`. The typed writer is `renderUrl`.
3. (Owner, 135) In Effect and fp-ts, the failures of a result have a `_tag`. A wrong description throws, and its `cause` has a `code`. So `InvalidRoute`, `NoCommonPattern`, `ListRefusal` and `NotAFunction` have a `code` there, `RouteFailure` has both forms, and `describeFailure` takes both. In neverthrow, every failure has a `code`.
4. (Coordinator) In Effect and fp-ts, the exported `InvalidSegment`, `InvalidPath` and `NotARoute` are the types with a `_tag`. The reason inside a thrown `InvalidRoute` has a `code`, and so does the `NotARoute` that `parts` and other functions throw. A program cannot name those two types from these entries. This is no finding.
5. (Coordinator) fp-ts takes the route first, and then the URL or the values. Effect and neverthrow take both at once.
6. (Coordinator) No generator writes these entries. The tests compare them with the main entry instead.
7. (Owner, 173) The types that the declarations of a program need are exported. (Coordinator) `WithDescription` is one of them, because the type of `append(user)` shows it.
8. (Coordinator) A comment names only functions that its entry exports. The gate `route-comments.test.ts` checks a part of this, as the table of tests says.
9. (Owner, 144) The three test servers answer 404 for another path or a bad value in the path, and 400 for every other fault of the URL, such as a bad query. A link that the server itself cannot write is a 500.
10. (Coordinator) `docs`, `README.md`, `CHANGELOG.md` and `.github` follow after this session. Sentences there that speak of four entries are no finding.

## Tests to turn green

The patch has them. If an assertion is too weak, you may make it stricter: name the fault that it lets through, show that the stricter test fails with that fault, and list it in the handoff. Never make an assertion looser.

| File | Must fail for |
| --- | --- |
| `route-adapters.test.ts` | A function that gives another value or failure than the main entry, or throws |
| `route-adapter-exports.test.ts` | A name that is missing or too many, or a cause or sentence that differs |
| `route-servers.test.ts` | A server that answers one of the listed requests in another way than ruling 9 says, or logs another line |
| `route-adapter-types.test.ts` | A result, a failure or an inferred value with another type, or a wrong use that compiles |
| `route-adapter-bundles.test.ts` | An entry that imports another library. A reader, a writer or `param` that brings the sentences of `describeFailure` or code that throws. A writer or `param` that brings the reader |
| `route-comments.test.ts` | A comment on an export that names, as code, something that another entry for routes exports and this one does not. Other names and line comments are for the reader of the code |
| `declarations.test.ts` | A program that exports something of an entry and does not compile |
| `package.test.ts` | An entry that is missing, or does not load, in the installed package |
| `untyped-matrix.test.ts` | A function that gives something else than its failure for a value of another kind |
| `route-url-sweep.test.ts` | A URL that does not fit the type of its route, also for a route without a query |
| `random-run.test.ts` | A test with random cases that the random run leaves out |

## Rules

- Change only the files of the table. A new test goes into one of its test files. In `package.json` and `tsconfig.build.json`, change only the entries. Do not change `README.md`, `CHANGELOG.md`, `docs`, `.github`, `architecture.layers.json`, `tools/vendor`, `.claude/skills` or `AGENTS.md`. No other existing test may change. The package tests install their own tarball in a temporary folder, without the network. That is allowed.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries.
- Do not commit, do not use the network, and do not install anything in the project.
- Do not run the speed tests (`tools/gates/*cost*.test.ts`), `bun run check`, which includes them, or `bun run check:windows`. GitHub runs them.
- You may run these as often as you like:
  - `git apply` of the spike, and `node --test <files>`
  - `node_modules/.bin/tsc --noEmit -p <project>`, where the project is `.`, `test` or `tools/gates`
  - `node_modules/.bin/prettier --check .`, and `node_modules/.bin/prettier --write <files>`
  - `node tools/gates/check-<name>.ts`, where the name is `vendor`, `layers`, `lint`, `gate-lint` or `recursion`
  - `bun run prose`, and `bun run baseline`
- All tests but the speed tests: `node --import ./tools/gates/property-seed.ts --test $(find tools/gates -name '*.test.ts' ! -name '*cost*') "test/**/*.test.ts"`. Run nothing else at the same time.
- Before you give `node --test` a pattern, check that it matches a file. Without a file, Node runs every test, the speed tests included.
- If you correct behavior, add a test and watch it fail before the correction. Apart from that, make no deliberate defects. The coordinator plants them after your work.
- On macOS, `tools/gates/disk-names.test.ts` fails in your sandbox with `EPERM` for the name with U+0378. This is expected. Report it in one line, and do not change the test.

## Done when

Your work is complete when every test above passes, the commands above exit 0 with no test skipped, apart from the disk test that the rules name, and the handoff is written. If a command is denied, quote the denial in the handoff and do not get the same result another way. Then finish the work that does not need that command.

The handoff is your final message. It lists what you changed in the patch and why, every file that you read in full, every changed file that you did not read in full, and each command with its exit code. Work left to the coordinator goes under the heading "For the coordinator", and so does a question that this task leaves open, with what the code does now. Neither is a reason to write "Work incomplete", and neither is the disk test. Write those words only if you stopped early.

## For the review of the finished work

Open every path under "Changed paths" of your brief and read it in full, the tests included. In your reply, list each changed path that you did not read in full, or say that there is none. If there is one, write the line `Review incomplete: <reason>`, as the last part of your brief describes.

## For the coordinator alone

- After each review, run `coverage.py` on its log and compare the result with the reviewer's own list. This session has about 1,300 measured lines.
- After each launch that changes files: read the whole difference, plant the 37 defects of `defects-r15.py`, all caught in the spike, and a round on GitHub, on the branch `probe/routes-r15`, which the owner's standing approval for probe branches covers.
- The commit stays local until the pull request for all sessions of the routes.

## Task review

Claude reviewed the first version of this task and its spike on 2026-12-28 (my7giup9-w3b7df), with seven findings. The coordinator checked each.

| Finding | Answer |
| --- | --- |
| F1, the servers answer a bad query in different ways | Right, but the answer is 400, as the owner decided, and not 404. Ruling 9, three more requests in the test, and all three servers corrected. In the Effect server, a link that cannot be written no longer reaches the handler of the 404 |
| F2, `NotARoute` is missing from ruling 4 | Added |
| F3, the comment on `describeFailure` lists only three functions that throw | Corrected in the spike |
| F4, no bundle of `render`, `renderUrl` or `parse` alone | Added. The planted defects are caught |
| F5, the gate for comments checks less than the table says | The table and ruling 8 say what it checks |
| F6, the number of added lines | Corrected |
| F7, two gates that the review could not run | Both pass on the spike |
