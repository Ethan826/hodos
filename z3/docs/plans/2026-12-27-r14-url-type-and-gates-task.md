# R14: routes, the exact type of a written URL, and the gates

The fourth session for [the design of the typed routes](2026-12-25-routes-design.md), issue 56. [R13](2026-12-27-r13-entry-task.md) made the public functions, and they are in the base.

This session adds `safeRenderUrl`, which writes a URL as `safeRender` does and gives it a type such as `/users/${number}`. It also adds the tests of the types, the tests with real routers, and the gates that need nothing but the routes. The next session makes the entries for Effect, neverthrow and fp-ts. It also puts all entries for routes into `package.json`, because the gates of the package check them together.

Read `AGENTS.md`, `docs/code-style.md`, `docs/architecture.md`, the design and the section "Typed routes" of `docs/decisions.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`. `AGENTS.md` lists other skills, which are not in this worktree. The coordinator follows those. Where the design and `docs/decisions.md` differ, `docs/decisions.md` is right, and a ruling below wins over both.

## Start from the spike

Run `git apply docs/plans/2026-12-27-r14-url-type-and-gates-spike.patch`. It has all the code and tests of this session, 1,640 added lines in 27 files:

| File | Content |
| --- | --- |
| `src/format/route-url-type.ts` | `RouteUrl`, the type of the URLs that a route writes |
| `src/facade/routes/reading.ts`, `typed.ts`, `index.ts`, `shared.ts` | `safeRenderUrl`, and the export of both |
| `src/domain/route.ts`, `src/format/conversion-faults.ts`, `render.ts`, `route-input.ts`, `test/facade/route-attacks.test.ts` | The five points of the last review of R13: `joinRoutes` alone decides that something is no route, one field order in `conversion-faults.ts`, `isEmptyText` in `render.ts`, another name for the private type `Closed` of `route-input.ts`, and a test name that says what it counts |
| `src/domain/route-types.ts`, `route-end-types.ts`, `src/facade/routes/describing.ts`, `named-types.ts` | `NoQuery` and `Open`, so that a type can say what it does not know (ruling 3) |
| `test/facade/route-routers.test.ts` | The patterns and URLs of routes in the router of Effect and in `URLPattern` |
| `test/facade/route-wrong-values.test.ts` | One more function, and a second route of another kind |
| `tools/gates/route-entry-types.test.ts`, `route-url-types.test.ts`, `route-url-sweep.test.ts`, `route-url.fixtures.ts`, `compiler-fixture.ts` | The types of the entry and of the URLs, checked by the compiler |
| `tools/gates/route-bundles.test.ts`, `route-realms.test.ts`, `route-list-holes.test.ts`, `tag-guard.test.ts` | What a bundle holds, objects of another frame, memory, and who may tell tags apart |
| `tools/gates/route-cost.test.ts`, `route-cost.fixtures.ts` | The speed tests |

Read every line as a strict reviewer would, against `docs/code-style.md`, the four skills and the rulings, and correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is.

Keep the names and types of the exported functions. The next session is written against them. If one has to change, say why in the handoff.

## Input domain

`RouteUrl` is a type, so its input is the type of a route. It may be wider than the URLs that Hodos writes, and never narrower. Only a cast can make it false.

| The description has | The type has there |
| --- | --- |
| A fixed name that needs no escape | That name |
| A fixed name that is escaped, or one of the type `string` | `${string}` |
| `integer` or `boolean` | `${number}`, or `"true" \| "false"` |
| `oneOf` with texts that need no escape, or with numbers or booleans whose text needs none | Those texts |
| `oneOf` with one text that is escaped | `${string}` for all of them |
| A slash at the end | `/` at the end. The path `/` has no second one |
| A type of the program that hides how the route ends | Both ends |
| Two joined routes | The path of both, the end of the second, and a query if one of them has one |
| `text`, `number`, `instant`, `pair` or a conversion of the program | `${string}`. A conversion that `transform` makes in a pipe has the type of the one inside |
| A second set of texts in the same path | `${string}`, because TypeScript gives up at 100,000 combinations |
| A path of unknown length | `${string}` at its end |
| No query, because it was left out or dropped with `withoutQuery` | Nothing after the path |
| A query of the type `{}` or `object`, also a literal `{}` | Nothing, or `?${string}` |
| A query whose names are not known, such as `Record<string, QueryPart>` | Nothing, or `?${string}` |
| A query with only optional parameters | Nothing, or `?${string}` |
| A query with a required parameter that is sure to be written | `?${string}` |

## Rulings

All are settled. The numbers after "Owner" are those of the owner's list of decisions, which is not in this worktree.

1. (Owner, 129) The exact type is a second function. `safeRender` keeps the type `string`.
2. (Owner, 135) The names are `safeRenderUrl` and `RouteUrl`.
3. (Owner, 173) `RouteUrl` and `PatternOf` are never false without a cast. A route described without a query has the query type `NoQuery`, which is neither `{}` nor `object`, because a program can hide a query behind those two. `Open` marks a route that is known to have no slash at its end, and `Closed` one that has it. A route with neither mark gives both ends. So `route(path, {})` gives a wider type than `route(path)`. `NoQuery` and `Open` are exported, because the declarations of a program name them.
4. (Coordinator) The parameters of a query are not spelled out, because a type cannot say in which order the names of an object stand.
5. (Coordinator) `joinRoutes` takes `unknown`, so that the core decides alone. `append(first, undefined)` and `safeAppend(first, undefined)` stay refused with `NotARoute`.
6. (Coordinator) The second signatures in `typed.ts` are allowed in that one file, as in the released `src/domain/flow.ts`. The type tests of this session check them.
7. (Coordinator) Only `public-route-failure.ts` and `public-query-failure.ts` import `src/domain/is-tagged.ts`. The core does not either, because one of its files could hand the guard on. The gate checks all of `src`.
8. (Coordinator) A workload of the speed tests makes its URL once, before the measurement. A copy of a long text in each call costs more than the reader, and jumps above about 100,000 characters. Do not change the limits, the sizes or the list of workloads.
9. (Coordinator) `package.json`, `tsconfig.build.json`, the gates of the package, the sweep of untyped values in `tools/gates/untyped-*.ts` and the gate for the comments of the entries come with the next session. Their absence here is no finding.

## Tests to turn green

The patch has them. If an assertion is too weak, you may make it stricter: name the fault that it lets through, show that the stricter test fails with that fault, and list it in the handoff. Never make an assertion looser.

| File | Must fail for |
| --- | --- |
| `route-url-types.test.ts` | A type that differs from the table above, a hidden query or slash that the type does not admit, a URL of another route that is accepted, or three sets of 50 texts that do not compile |
| `route-url-sweep.test.ts` | A written URL that does not fit the type of its route, or a typed writer that gives another result than the plain one |
| `route-entry-types.test.ts` | A value with a wrong type, a wrong use that compiles, or an export that is missing or not approved |
| `route-routers.test.ts` | A URL that a router reads as other values, or a pattern that it does not read |
| `route-bundles.test.ts` | A part of the routes in the main entry, or in the bundle of a function that does not need it, `safeRenderUrl` included |
| `route-realms.test.ts` | A date of another frame that is refused, or an object of values of another frame that is accepted |
| `route-list-holes.test.ts` | A walk over the longest list, which needs more than 64 MB or more than 20 seconds |
| `tag-guard.test.ts` | A third file that uses the guard |
| `route-wrong-values.test.ts` | A first or second route of another kind that is accepted, by `append` or by `safeAppend` |
| `route-cost.test.ts`, on GitHub only | Work that grows faster than the input |

## Rules

- Change only the files of the table. A new test goes into one of its test files. If `route-entry-types.test.ts` gets longer than the 350 lines of the lint, move a part to a new file, `tools/gates/route-entry-uses.test.ts`. Do not change `README.md`, `CHANGELOG.md`, `docs`, `.github`, `package.json`, `tsconfig.build.json`, `tools/vendor`, `.claude/skills` or `AGENTS.md`. No other existing test may change.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries.
- Do not commit, do not use the network, and do not install anything in the project.
- Do not run the speed tests (`tools/gates/*cost*.test.ts`), `bun run check`, which includes them, or `bun run check:windows`. GitHub runs them. `tools/gates/route-cost.test.ts` is one of them. If you change `route-cost.fixtures.ts`, run one workload at a small size: `node tools/gates/route-cost.fixtures.ts fragment 50 1`.
- You may run, as often as you like: `git apply` of the spike, `node --test <files>`, `node_modules/.bin/tsc --noEmit -p <project>` for `.`, `test` and `tools/gates`, `node_modules/.bin/prettier --check .`, `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` for `vendor`, `layers`, `lint`, `gate-lint` and `recursion`, `bun run prose` and `bun run baseline`.
- All tests but the speed tests: `node --import ./tools/gates/property-seed.ts --test $(find tools/gates -name '*.test.ts' ! -name '*cost*') "test/**/*.test.ts"`. Run nothing else at the same time.
- Before you give `node --test` a pattern, check that it matches a file. Without a file, Node runs every test, the speed tests included.
- If you correct behavior, add a test and watch it fail before the correction. Apart from that, make no deliberate defects. The coordinator plants them after your work.
- On macOS, `tools/gates/disk-names.test.ts` fails in your sandbox with `EPERM` for the name with U+0378. This is expected. Report it in one line, and do not change the test.

## Done when

Your work is complete when every test above but `route-cost.test.ts` passes, the commands above exit 0 with no test skipped, apart from the disk test that the rules name, and the handoff is written. If a command is denied, quote the denial in the handoff and do not get the same result another way. Then finish the work that does not need that command.

The handoff is your final message. It lists what you changed in the patch and why, every file that you read in full, every changed file that you did not read in full, and each command with its exit code. Work left to the coordinator goes under the heading "For the coordinator", and so does a question that this task leaves open, with what the code does now. Neither is a reason to write "Work incomplete", and neither is the disk test. Write those words only if you stopped early.

## For the review of the finished work

Open every path under "Changed paths" of your brief and read it in full, the tests included. In your reply, list each changed path that you did not read in full, or say that there is none. If there is one, write the line `Review incomplete: <reason>`, as the last part of your brief describes.

## For the coordinator alone

- After each review, run `coverage.py` on its log and compare the result with the reviewer's own list. This session has about 950 measured lines.
- After each launch that changes files: read the whole difference, plant the 30 defects of `defects-r14.py`, `defects-r14-review.py` and `defects-r14-types.py`, all caught in the spike, put the files under the code of the next session and run its tests, and a round on GitHub, on the branch `probe/routes-r14`, which the owner's standing approval for probe branches covers.
- The commit stays local until all sessions of the routes are done.

## Task review

Claude reviewed the first version of this task and its spike on 2026-12-27 (my6t402i-161cw0), with nine findings. The coordinator checked each.

| Finding | Answer |
| --- | --- |
| F1, the type is false in one case | The owner wanted a sound type. Ruling 3 has it, and a second case, the hidden slash, is closed too |
| F2, the table leaves out cases | Added |
| F3, no bundle of `safeRenderUrl` alone | Added. The planted defect is caught |
| F4, no limit of time for the longest list | Added. The planted defect is caught |
| F5, a file of the core could hand on the guard | Ruling 7. The planted defect is caught |
| F6, no room in `route-entry-types.test.ts` | The first rule |
| F7, the five points of R13 are not listed | In the table of files |
| F8, which branch the rounds on GitHub use | In the section for the coordinator |
| F9, the name in the adapters | The owner approved `renderUrl` (172). It comes with the next session |
