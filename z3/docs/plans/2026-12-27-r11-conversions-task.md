# R11: routes, conversions and descriptions

The first of four sessions for [the design of the typed routes](2026-12-25-routes-design.md), issue 56. The base is hodos-path 1.1.2.

A program describes a URL once, such as `/users/7?page=2`. Hodos then writes that URL from typed values, and reads it back into them. The four sessions build this in order:

1. Conversions, such as `integer`, and descriptions of a route. This task.
2. Writing and reading a URL.
3. The public entry `hodos-path/routes`.
4. The entries for Effect, neverthrow and fp-ts.

Nothing in this session is public. No function writes or parses a URL yet.

Read `AGENTS.md`, `docs/code-style.md`, `docs/architecture.md` and the design first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`. `AGENTS.md` lists other skills, which are not in this worktree. The coordinator follows those. Where the design and a ruling below differ, the ruling is right.

## Start from the spike

Run `git apply docs/plans/2026-12-27-r11-conversions-spike.patch`. It has all the code and tests of this session, 2,730 lines in 29 files:

| File | Content |
| --- | --- |
| `src/domain/conversion.ts`, `combined-conversions.ts` | The sealed conversion, `list` and `optional` |
| `src/domain/route.ts`, `route-pieces.ts`, `route-names.ts`, `invalid-route.ts` | A description of a route, its rules and its failures, and joining two routes |
| `src/domain/route-types.ts`, `route-name-types.ts` | What the compiler knows about a route |
| `src/domain/equivalence.ts`, `plain-object.ts`, and additions to `holes.ts`, `list.ts`, `result.ts` and `segment-rules.ts` | Small helpers. Some have their first use in session 2 or 3 |
| `src/format/conversion.ts`, `conversions.ts`, `pair.ts`, `instant-time.ts` | A program's own conversion, `transform`, the built-in conversions and `pair` |
| `src/format/conversion-text.ts` | Writes a value and checks that its text reads back |
| `src/format/written-text.ts` | The type of a text in a URL |
| `test/format/conversions`, `conversion-parts`, `transform`, `pair`, `route` and `route-wrong-kinds` (`.test.ts`), with `route-fixtures.ts` and an addition to `returns.ts` | The tests |
| `tools/gates/shown-routes.test.ts` | What `console.log` shows for a route and a conversion |

Read every line as a strict reviewer would, against `docs/code-style.md`, the four skills and the rulings, and correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is.

Some comments name things of a later session: `conversionFaults`, the public `append`, the public forms of `closeRoute` and `dropQuery`, the lenient reader, and `route-entry-types.test.ts`. Leave those names. A helper without a use in this session stays too.

Some comments state facts about other software. The coordinator checked them. The design has the test with six routers, `Optic.makePrism` and `SchemaTransformation` are in the installed version of Effect, and a type test of session 3 covers the limit of about 1,000 characters. Leave these facts. If one looks wrong, say so in the handoff.

## Input domain

Types refuse most wrong values. A program can still pass them with the type `any`, so each function has an answer for them. Outside the domain: a revoked `Proxy`, and an object whose getter throws.

| Argument | Right | Anything else gives |
| --- | --- | --- |
| The path of a description | A list with an item at every index and no named property. An item is a text or a plain object with `name` and `as` | `InvalidDescription`, or the failure of the name or conversion |
| The query of a description | A plain object of conversions | `InvalidDescription`, or the failure of the name or conversion |
| The argument of `conversion` and `transform` | An object or a function with `read` and `write` | A route that uses the result is refused with `InvalidConversion` |
| What a program's `read` returns | `{ success: true, data }`, or `{ success: false, error }` with a text | A refusal that says "another value" |
| The conversion inside `list`, `optional`, `pair` and `transform` | A conversion that has a place there | `InvalidConversion` for something else, `MisplacedConversion` for a real one in the wrong place |
| The choices of `oneOf` | One or more texts, or finite numbers, or booleans, all of one kind | `InvalidConversion` |

## Rulings

All are settled. The numbers after "Owner" are those of the owner's list of decisions, which is not in this worktree.

1. (Owner, 127) `transform` wraps a conversion. `read` can refuse and `write` cannot. It has one call style, for a pipe.
2. (Owner, 127) A pair is one line of CSV, so `[1, 5]` is `1,5`.
3. (Owner, 127) A failure gives the position of a refused name and never the name. The `reason` inside is the released failure of `url.segment`, so `DotSegment` keeps its `text`, which can only be `.` or `..`. `RepeatedName`, `InvalidConversion` and `MisplacedConversion` have a `name`, because that name was accepted.
4. (Owner, 129) `oneOf` also takes numbers and booleans.
5. (Owner, 144) One call of `oneOf` has choices of one kind. (Coordinator) An empty call is refused.
6. (Coordinator) `conversion(f)` is `transform(f)` of a conversion that takes any text, so the rules exist once.
7. (Coordinator) A codec has `equals`. Only `conversionFaults` of session 3 calls it.
8. (Owner, 71) A wrong conversion, such as `conversion({})`, gives `InvalidConversion` when a route is described with it. The design is older and lacks this failure. (Coordinator) Making the conversion does not throw, because only the route knows the name of the parameter.
9. (Coordinator) A path with a hole or a named property, or an item that is no text and no plain object, gives `InvalidDescription`. 1.1.2 refuses a list of names with an empty place too.
10. (Coordinator) `validateAll` has its tests in session 2, where it is first used.
11. (Coordinator) The tests that write or parse a whole URL come with session 2, in files that end in `-in-routes.test.ts`. The tests of the types come with session 3, because they use the public functions. Their absence here is no finding.

## Tests to turn green

The patch has them. If an assertion is too weak, you may make it stricter: name the fault that it lets through, show that the stricter test fails with that fault, and list it in the handoff. Never make an assertion looser.

| File | Must fail for |
| --- | --- |
| `conversions.test.ts` | A second spelling that is read, a date written by its own method, a value of another kind that is written |
| `conversion-parts.test.ts` | A program's method that loses its object, `undefined` passed to a program's `write`, a `read` that returns no result, a wrong comparison of pairs, lists or wrapped values |
| `transform.test.ts` | A wrapper that skips the conversion inside, or loses its choices |
| `pair.test.ts` | Missing or needless quotes, a pair with a hole, a choice in a pair that no path can have |
| `route-wrong-kinds.test.ts` | A stranger taken for a conversion, choices of two kinds, a path with a hole, an item `7`, a parameter whose name is no text |
| `route.test.ts` | A wrong description that is taken, a name that is read twice, a route that can be changed |
| `shown-routes.test.ts` | A route that prints its private data |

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

## For the reviewer

Open every path under "Changed paths" and read it in full, the tests included. In your reply, list each changed path that you did not read in full, or say that there is none. If there is one, write the line `Review incomplete: <reason>`, as the last part of your brief describes.

## For the coordinator

- After each review, run `coverage.py` on its log and compare the result with the reviewer's own list.
- After each launch that changes files: read the whole difference, run `defects-1.py` (33 defects, and each makes a test fail in the spike), and a round on GitHub.
- The commit stays local until all four sessions are done.

## Task review

Claude reviewed the first version of this task and its spike on 2026-12-27 (my6jv9jz-rasyxd), with nine findings. The coordinator checked each.

| Finding | Answer |
| --- | --- |
| F1, wrong kinds of values have no test here | Corrected. Their tests were planned for session 2. Six moved here, and `conversion-parts.test.ts` tests what a `read` returns |
| F2, comparisons and `validateAll` have no test | Corrected for the comparisons. Ruling 10 for `validateAll` |
| F3, `DotSegment` has a text | Ruling 3 |
| F4, `InvalidConversion` is not in the design | The owner decided it (71). Ruling 8 says so |
| F5, `InvalidDescription` is wider than in the design | Rulings 5 and 9 |
| F6, facts without a source | The coordinator checked them, and the task says where they come from |
| F7, more names of later sessions | Corrected |
| F8, the place of new tests | Corrected |
| F9, the reviewer could not run the patch | The coordinator ran it. It applies, and all checks pass |
