# R01: the core of the typed routes

The first of three sessions for [the approved design](2026-12-25-routes-design.md). Terms: one Codex review of this task, then at most four paid launches, of which one may be a correction. Each round is tested on GitHub
through a temporary branch, `probe/r01`. The owner approves the launches and the closing of the session. Landing follows the standing approval for changes that pass on GitHub.

Four skills are in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`. Load them.
`AGENTS.md` names other skills, which are not in this worktree. The coordinator follows those, and you need nothing from them. Read `AGENTS.md`, `docs/code-style.md`,
`docs/architecture.md` and the design first.

## What this session makes

A program describes a URL once, such as `/users/:user_id/reports?page=2`. From the description, Hodos writes the URL from typed values and reads a URL back into them. This session makes the part of that in Domain and
Format: conversions, descriptions and joining, the writer, the two readers, the pattern for routers, and the types.

Nothing is public yet. The entry `hodos-path/routes`, the public failure codes, `describeFailure`, `conversionFaults`, `parts`, the two call styles of `append`, the growth tests and the attack table come in the
second session, and the adapters in the third. The main entry does not change.

## Start from the spike

Run `git apply docs/plans/2026-12-25-r01-routes-core-spike.patch`. It has working code and tests for the whole task. The check passes with it on macOS and on GitHub. Read every line as a reviewer would, against the design,
`docs/code-style.md`, `readable-functional-code` and the table below. Correct what falls short. Look hardest at the comments. Many are short, and `docs/code-style.md` asks for the terms of URLs
and Unicode to be explained where a reader first meets them, for the reason behind a rule, and for examples. If you find nothing to change, say so in the handoff. That is a complete result.

| File | Content |
| --- | --- |
| `src/domain/conversion.ts` | The sealed conversion, `list` and `optional` |
| `src/domain/route.ts`, `route-names.ts`, `invalid-route.ts`, `plain-object.ts` | Descriptions, their rules and failures, and joining |
| `src/domain/route-types.ts`, `route-name-types.ts` | What the compiler knows about a route |
| `src/format/conversion.ts`, `conversions.ts`, `conversion-text.ts` | A program's own conversion, the built-in ones, and writing with a check |
| `src/format/route-render.ts`, `route-values.ts`, `route-input.ts` | The writer |
| `src/format/route-parse.ts`, `route-path.ts`, `query-values.ts`, `query-text.ts`, `query-encoding.ts`, `route-entries.ts` | The two readers |
| `src/format/invalid-route-values.ts`, `route-pattern.ts` | The failures of writing and reading, and the pattern |

## Input domain

`describeRoute`, `renderRoute`, `parseRoute` and `parseRouteLenient` can get any JavaScript value for a description, for values or for a URL. They never throw, apart from the cases below, which are outside the domain:

- An exception from a function or a getter of the program's own.
- An exception from a proxy. A revoked proxy throws whenever code inspects it, and JavaScript has no standard way to check for a proxy first. `safeDirectoryFrom` in 1.0 throws there too.
- A text longer than JavaScript allows.
- A forged conversion or route: an object that a program made with the private symbol of a real one. Hodos does not detect a forged `Segment` either.
- `list` or `optional` called with something that is not a conversion, which only code that passes the types by can do.

The public functions of the second session will be the only callers.

## Rulings

1. (Owner, 2026-12-25) The design, with the section "Changes after the trial".
2. (Coordinator) Every conversion has one form: a shape (`single` or `list`), a presence (`required` or `optional`), and the codec for one value. No type or function is recursive over conversions.
3. (Coordinator) In two places the compiler takes our word for a type, and nowhere else: `write` is a method in `ErasedFunctions`, so that a writer for one type can stand where any value may come, and `Sealed` and `Route` have a key
   that no value has. Keep the comments that say why.
4. (Coordinator) `InvalidPathValue` in the writer has `expected` or `reason`, as in the design.
5. (Coordinator) The tests of descriptions are in `test/format`, because they need conversions, and the layer gate lets a test in `test/domain` import only Domain.
6. (Coordinator) Joining is associative in this sense: both groupings give equal routes, or both refuse. The reasons can differ. One grouping can find `RepeatedName` first and the other `EndsWithSlash`.
7. (Owner, 2026-12-25) A query has at most one fault for each declared parameter. For a list, it is the fault of the first bad item, with the `position` of that item, from 0. The fault of a single value has no `position`. Nor has the fault of a list parameter whose value is not a list.
   The type of `failures` says that the list has at least one item.
8. (Coordinator) The second session adds and tests these, because they are about public functions: the loose types of `safeRoute`, the literal type of `pattern`, and the pattern in Effect's router and in `URLPattern`.
9. (Coordinator) `tools/gates/route-types.test.ts` declares functions with the types that the public ones will have. The second session replaces them with the real ones.

## Promises to test

The coordinator made each change in the last column on the spike, one at a time, 65 in all. An assertion failed each time. Do not make them again.

| Promise | How the test shows it | Change that makes it fail |
| --- | --- | --- |
| A description is refused with its exact fault, or copied and frozen | `route.test.ts`, one row for each word of the design's list | A rule for names is left out. Lists in lists are allowed. The path is not copied. A stored piece can be changed |
| Joining groups either way, refusals included, and the route with no names changes nothing | `route-laws.test.ts`, all 4,096 triples of 16 small routes | A slash before the end is allowed. Shared query names are allowed. The second path is written first |
| Each conversion has one spelling, and reading undoes writing | `conversions.test.ts`: tables, and a property over built values | The second writing is not compared. A date is known by its prototype. A date is written by a `toISOString` of its own |
| Nothing that a program passes disappears | `route-render.test.ts`: names that are misspelled, hidden, inherited, symbols, or of a class | Undeclared names are ignored. Hidden names are missed. `null` counts as absent |
| A URL has one written text, and `new URL` keeps it | The same file | A quote is not escaped. An empty item is written |
| `parseLenient` reads what `URLSearchParams` reads, less the design's refusals, and `parse` takes exactly the texts that Hodos writes | `route-oracle.test.ts`: 54,241 queries with a text and a list, 37,449 with an integer, and 10,440 paths, judged by rules that share no code with Hodos | A plus stays a plus. The first repeat wins. The spelling is not compared |
| Each refusal has its exact failure, the first in the design's order, with the index in the whole URL | `route-parse.test.ts` | The index counts from the query. A fragment is accepted. Only the first fault of a query is reported. The position of a bad item is wrong |
| The compiler refuses 28 wrong uses, each on its own line, and takes the right ones, with `exactOptionalPropertyTypes` on and off | `route-types.test.ts` | Names of digits, or repeated names, are allowed in the types |
| A path of 200 names compiles | The same file | |

If you add a test or change one, watch it fail first for the right reason, and name the failing assertion in the handoff. If the code is already right, say so, and the coordinator will make the deliberate change.

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`, `README.md`, `CHANGELOG.md`, `docs`, `.github`, `bun.lock`, `package.json`, or anything in `src/facade` and `src/features`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries. No existing test changes. The spike adds one optional parameter to `compileText` in `tools/gates/compiler-fixture.ts`, which its other callers do not use.
- Make no commit and use no network. Install nothing in the project. The package tests install their own tarball offline in a temporary folder, which is allowed.
- Do not run the speed tests (`tools/gates/*cost*.test.ts`) or `bun run check`, which includes them. GitHub runs them.
- You may run, as often as you like: `node --test <files>` for other tests, `node_modules/.bin/tsc --noEmit -p <project>` for `.`, `test` and `tools/gates`,
  `node_modules/.bin/prettier --check .`, `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` for `vendor`, `layers`, `lint`, `gate-lint` and `recursion`,
  `bun run prose`, `bun run baseline` and `git apply` of the spike.
- All tests but the speed tests: `node --test $(find tools/gates -name '*.test.ts' ! -name '*cost*') "test/**/*.test.ts"`

## Done when

Your work is complete when you have read the spike and corrected what falls short, every promise has a test, the commands above pass with at least 1,858 tests and none skipped, and the
handoff is written. If a command is denied, quote the denial in the handoff and do not reach its effect another way. Then finish the work that does not need it.

The handoff is your final message. It lists what you changed from the spike and why, and each command with its exit code. Work left to the coordinator goes under the
heading "For the coordinator", and is no reason to write "Work incomplete". Write those words only if you stopped early.

## For the coordinator

The tools are in `.superpowers/r01`, which git ignores. Its README says how to run each one. The implementer needs none of them.

- Test each round on GitHub, on the seven jobs of `check.yml`, with `push-round.sh`, which adds a workflow for the branch. The local check covers macOS.
- Repeat the 65 changes on the final tree with `mu.py`.
- Run the full sets of the oracle once on the final tree (8.1 million checks), and the types with TypeScript 5.4.5.
- Measure the growth of the readers and the writer on the final tree with `oracle/traps.ts`. The spike grew at most 26 times at 16 times the size. The growth tests come in the second session.
- Run the TSDoc gate of `readable-functional-code` on `src`, from outside the repository, because it needs TypeScript 7. It passes on the spike.

## Task review

Codex reviewed this task on 2026-12-25 (`my3sjza3-pjbcz8`) and found nine things. The coordinator checked each one on a copy, and corrected the patch and the text above.

| Finding | Result |
| --- | --- |
| F1, the coordinator's tools | They existed, outside the worktree. The task now names them |
| F2, inputs that throw | A list whose iterator is not a function is fixed. Proxies and forged objects are outside the domain |
| F3, dates | Fixed. A date is written from its stored time |
| F4, types | Fixed: the Kelvin sign in a name, the names such as `__defineGetter__`, and a `read` that gives only `undefined`. The rest is in ruling 8 |
| F5, style | One function now has a name, and two comments explain more. The implementer judges the other comments |
| F6, freezing | Fixed, with a test |
| F7, joining | Ruling 6, and a test of the order in which a joined route is written |
| F8, evidence | A test of optional integers. The routers are in ruling 8 |
| F9, faults of a query | The owner decided ruling 7. The spike and the design have it, with tests |
