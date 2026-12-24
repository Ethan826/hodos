# T01: engineering gates for Hodos

Status: approved by the owner on 2026-12-21. T01a is done
([record](2026-12-21-t01a-session-record.md)). T01b is done
([record](2026-12-21-t01b-session-record.md)).

**Owner decisions (2026-12-21).**

- "Agreed. Let's add the dependency-free TypeScript lint profile to the
  Skills repo's rigor plan and make Hodos its first consumer."
- Later the same day: "I don't want to be blocked on Skills finishing up.
  Let's use what exists now, and re-plan as you mentioned."

The second decision removes the Skills producer slice (S09b) as a
prerequisite. Hodos adopts released artifacts now and moves to the shared
profile when it ships. The first version of this plan, with its survey of
sibling projects, is at commit 1e25f31.

**Goal:** the strongest gates available today stand in `bun run check`
before any path-algebra code is written.

**Inputs:** [vision](../../vision.md),
[architecture](../architecture.md), [research](../research.md) and
[layer table](../../architecture.layers.json). T01 changes none of the
twelve accepted decisions.

## What exists now

| Need | Artifact | Version |
| --- | --- | --- |
| Resolved import graph | dependency-cruiser (MIT, npm) | 18.9.1 |
| Typed lint, totality, suppression and recursion rules | Skills `skills/effect-v4/lint` | v4.1.0, commit 32c9edd |
| File, width and declaration budgets | Tarlatan `eslint.limits.rules.js` and `eslint.limits.measures.js` | v0.3.15, commit 3df3c4e |
| Lint toolchain | eslint 10.16.0, @eslint/js 10.0.1, typescript-eslint 8.74.0, eslint-plugin-functional 10.0.1 | the versions the Skills bundle was checked with |
| Compiler | TypeScript 6.0.3 | already pinned |
| Effect, for the optional adapter | effect 4.2.1 | npm `latest` on 2026-12-21 |

Effect is a dev dependency only. Domain and Features never import it. The
adapter tranche decides the optional peer range.

## Observed on a scratch copy of the seed (2026-12-21)

1. A Domain module importing the Facade passes today's `bun run check`.
2. A type error in a file under `tools/` also passes, because
   `tsconfig.json` includes only `src` and `test`.
3. dependency-cruiser, configured from `architecture.layers.json`, reported
   each forbidden edge tried: side-effect import, `import type`, inline
   `import("...").T`, re-export, literal dynamic import, `import =`,
   triple-slash reference, indirect relative spelling, npm package, Node
   module and unresolved path. A comment and a string holding the same
   text gave no report.
4. It allowed Runtime to import `node:path`, Format to import types from
   Features, and the Facade to import `effect/Combiner`. It refused a
   Format value import from Features and a Domain type import from Effect.
   Effect resolves only with `exportsFields` and `conditionNames` set.
5. Its exit code is the error count and wraps: 260 errors exited 4, so 256
   would exit 0. With TypeScript missing it scanned 0 modules and exited 0.
   The gate must judge the graph itself and compare the files scanned with
   an independent inventory.
6. It marks `import { type X } from` as type-only, though the compiler
   keeps a runtime import under `verbatimModuleSyntax`. It reports a
   relative import that leaves `src` as an ordinary local one. It misses a
   dynamic import with a computed argument, and a file in an undeclared
   directory that imports nothing.
7. The Skills bundle runs without importing Effect. `buildConfig` refuses
   an empty `coreLayers`. With Domain and Features as core layers, one
   configuration object holds the native-method and null-check bans whose
   replacements are Effect modules. Removing that object alone leaves the
   seed clean and the other rules active.
8. Two rules that remain have Effect-only replacements: the bans on
   reading `_tag` and on `.length`. See "Owner decision".
9. The lint, the recursion audit, the limits and dependency-cruiser all
   run under Node, without Bun.
10. Effect's declarations fail `tsc` under this project's `ES2022`-only
    `lib`. The adapter tranche needs its own compiler configuration, so
    that the core does not gain DOM globals.

## Slices

Each slice is one Tarlatan session with its own task file, written against
the tree it starts from.

| Slice | Content |
| --- | --- |
| T01a | Layer and dependency graph gate, source inventory, type-checked tooling. [Task](2026-12-21-t01a-layer-gate-task.md). |
| T01b | Vendored Skills bundle and Tarlatan limits with a digest lock, the dependency-free lint profile for `src` and `test`, the recursion audit, and must-fail fixtures for each. [Task](2026-12-21-t01b-lint-profile-task.md). |
| T01c1 | The gate tests meet the rules of `test`, the core refuses mutable and shared memory, and a fixture row pins how the core treats a computed `_tag` key. Done on 2026-12-22. [Task](2026-12-22-t01c1-gate-tests-task.md). |
| T01c2 | The rest of the gate code meets the same rules; it had 329 breaches on 2026-12-22. The owner has yet to decide whether it uses Effect. |

T01a comes first because it closes the observed gap and needs nothing from
Skills. Substantive Domain code waits for T01a and T01b.

The TSDoc gate waits for the first exported declaration. The seed has
none, so the gate would have nothing to check.

## Division of work

- The coordinator chooses versions, runs every install, commits the
  manifest and lockfile before a session opens, and copies `node_modules`
  into the supervisor worktree.
- The implementer writes the gate, its tests and its documentation. It
  installs nothing and does not edit `package.json` dependencies,
  `bun.lock`, `AGENTS.md`, `architecture.layers.json`, `vision.md` or
  `docs/research.md`.
- Gates and their tests run under Node 24 or later, the package's declared
  engine. The Skills records say Codex implementers could not run Bun
  there. The Tarlatan coordinator reports that a Codex implementer ran
  `bun run check` under Tarlatan on 2026-12-21. Hodos has not tested it, so
  the coordinator also runs `bun run check` in the worktree and in a fresh
  export.

## Roles and the trial

Hodos is not a target of Tarlatan's live-role trial. Adding it needs an
owner decision, a logged change to the frozen study and code written by
Codex (Tarlatan coordinator, 2026-12-21). The owner also decides whether a
check without a product test suite is enough, and confirms the first draw
and the anchor pushes.

The owner approved running T01a outside the trial, with Codex implementing
and Claude reviewing (2026-12-21). A draw needs a working Codex login first.
In v0.3.15 a Codex task review without a login refuses and creates nothing
(`src/program/task-review-checks.ts`, `requireLogin`). Only a Codex
`implement`, `correct` or `review` in an open session makes the home. The
T01a implementation launch does that. Its task review uses
`--client claude`. If the owner adds Hodos, the first enrolled task is the
next one frozen after the change is in place.

## Owner decision: `_tag` and `.length`

The bundle bans reading `_tag` and `.length` everywhere, and its suggested
replacements are Effect functions. On 2026-12-21 the owner approved this
rule for Domain and Features:

- `.length` is allowed.
- `_tag` is allowed only as the discriminant of a `switch`, and
  `switch-exhaustiveness-check` requires every case.

Both bans stay in the other layers. In tests the bundle itself allows
`.length` and bans `_tag`, and T01b keeps that.

## After T01b

On 2026-12-21 the owner agreed to add no more guardrails after T01b, and to
do T01c alongside or after the path core, so that it does not delay the
library. The rules a path slice needs for its own tests, such as the import
rules for `test`, are part of that slice.

The order from there, with line estimates from [research](../research.md),
section 7:

| Slice | Adds | Library lines |
| --- | --- | ---: |
| 1. Path core | Segment and path types, `append`, the law tests, following the [path core evidence plan](2026-12-21-path-core-evidence-plan.md) | 100-170 |
| 2. Windows, rendering and parsing | Windows admission and roots, native parsing and rendering, portable names | 180-300 |
| 3. URL paths | Codec and origin binding | 100-180 |
| 4. Effect adapters | Combiner, Reducer, Schema | 40-100 |
| 5. First consumer | The Skills fixture workflow, then release | none |

Slice 1 covers POSIX and URL. Slices 2 and 3 can swap.

## Moving to the shared profile

When Skills releases the dependency-free profile, a new slice replaces the
vendored bundle and the local adjustments. It keeps the Hodos fixtures and
requires them to pass unchanged before any gate here is removed.

## Done when

- T01a, T01b and T01c have closed with a standing gate review.
  T01c does not hold up the path slices.
- `bun run check` passes in the worktree and in a fresh export after
  `bun install --frozen-lockfile --offline --ignore-scripts`.
- The same command fails on each planted violation in the two tasks.
- Hodos has no runtime dependencies and no path implementation.

## Delegation

On 2026-12-21 the owner approved these steps: commit and push this plan
and the T01a task, commit the pinned dev dependencies locally, update the
supervisor worktree, and launch one Claude review of the T01a task. The
coordinator stops before opening a session. That review was
mxxtf2e6-wovyec, with 12 findings, all settled in the task.

Later that day the owner approved running T01a: commit the revised task
locally, open the session outside the trial with Codex implementing and
correcting and Claude doing every review, and run checks and reviews with
at most two corrections and at most seven more paid launches. `--waive`
and `--attest` are covered for those launches only. Product decisions,
closing the session, landing the code and every push come back to the
owner.

On 2026-12-21 the owner approved running T01b on the same terms: outside
the trial, Codex implementing and correcting, Claude reviewing, at most two
corrections and at most seven paid launches. The owner also confirmed how
T01b treats test files (its rulings 8 and 9). Closing, landing and every
push come back to the owner.

On 2026-12-21 the owner approved the path core slice
([P01](2026-12-21-p01-path-core-task.md)): pin fast-check, run one Codex
task review, revise the task, then open the session without asking again,
on the same terms as T01b. The owner also chose named constructors,
`posix.segment(text)`, and POSIX with URL first, leaving Windows to the
next slice. Closing, landing, every push and any product decision come
back to the owner.

On 2026-12-21 the owner approved running the path core tests
([P02](2026-12-21-p02-path-core-tests-task.md)): a paid Codex task review,
then the session without asking again, on the same terms as T01b: at most
two corrections and at most seven paid launches after the task review.
Closing, landing, every push and any product decision come back to the
owner.

On 2026-12-21 the owner also approved adding a constructor that builds a
directory from raw texts and returns a `Result` naming the text that
failed. It is its own slice after P02, and its name and error shape are
still to be decided.

On 2026-12-22 the owner accepted the one minor finding of P02's final
review, moved its fixture row to T01c, and approved closing P02 and landing
it on local `main`. P02 used six of its seven launches and both corrections.

Mutants of `append` made a `deepEqual` on 400,000 texts build a diff that
took tens of gigabytes for each process, and running four at once crashed the
owner's computer on 2026-12-22, and very probably on 2026-12-21. Both reviews
before the crash was traced missed it, because the tests pass quickly when
the code is right. Tests now compare long lists to a boolean. Run mutants one
at a time, under a time limit and a memory limit, and count a run stopped by
either limit as a failure.

On 2026-12-22 the owner read and approved the `directoryFrom` draft, to be
written and tested by the coordinator with no paid launches. Its first long
test fell into the same trap: a missed failure made `deepEqual` print a
200,001-name path. The memory limit stopped it. A test on a long value first
asserts the shape of the result, then compares only short parts.

On 2026-12-22 the owner approved splitting T01c in two and the coordinator
doing T01c1 directly, with no paid launches and so no independent review.

On 2026-12-22 the owner had the work that the coordinator did outside
Tarlatan taken out, back to 9c55dac, and approved auditing it as implemented
([P03](2026-12-22-p03-posix-as-implemented-task.md)): one Codex task review,
then the session, with Codex implementing and correcting and Claude reviewing,
at most two corrections and at most seven paid launches after the task review.
Closing, landing, every push and any product decision come back to the owner.

The P03 session mxz61fwz-cl3cdg used one launch and was closed as abandoned on
2026-12-22, with the owner's OK. Its audit corrected three defects, and it
stopped on a question. The owner answered it and approved a second session,
[P03b](2026-12-22-p03b-posix-audit-review-task.md), on the audited code, within
the six launches and two corrections that are left.

P03b closed as finished on 2026-12-22, after five of the seven launches and one
correction. The owner overruled three minor findings and approved landing it on
local `main` ([record](2026-12-22-p03-session-record.md)).

On 2026-12-22 the owner approved the Windows session
([P04](2026-12-22-p04-windows-task.md)): one Codex task review, then the
session, with Codex implementing and correcting and Claude reviewing, at most
two corrections and at most seven paid launches after the task review. The
coordinator runs the mutants that Codex proposes. Closing, landing, every push
and any product decision come back to the owner.

P04 closed as finished on 2026-12-22, after six of the seven launches and both
corrections. The owner overruled one minor finding, on the audit alone, and
approved landing it on local `main` ([record](2026-12-22-p04-session-record.md)).

On 2026-12-22 the owner approved the URL text session
([P05](2026-12-22-p05-url-text-task.md)), written fresh and not ported from the
draft: one Codex task review, then the session, with Codex implementing and
correcting and Claude reviewing, at most two corrections and at most seven paid
launches after the task review. `--waive` and `--attest` are covered for those
launches only. A product question from the task review goes to the owner before
the session opens. The coordinator runs the mutants. Closing, landing, every
push and any product decision come back to the owner.

P05 closed as finished on 2026-12-22, after all seven launches and both
corrections. One launch was lost to the provider's usage filter. The last review
had no findings, and the owner approved landing it on local `main`
([record](2026-12-22-p05-session-record.md)).

On 2026-12-22 the owner approved the Windows check session
([W01](2026-12-22-w01-windows-check-task.md)): one Codex task review, then the
session, with Codex implementing and correcting and Claude reviewing, at most two
corrections and at most six paid launches after the task review. `--waive` and
`--attest` are covered for those launches only. The owner also approved committing
the task on local `main`, and pushing each round's code to the temporary branch
`probe/windows` to run it on Windows. Closing, landing, pushing `main` and any
product decision come back to the owner.

W01 closed as finished on 2026-12-22, after seven launches and both corrections. The
owner approved the seventh launch, for the last review, which had no findings. The
owner also approved landing it on local `main`, pushing `main`, deleting
`probe/windows` and closing issue 2 ([record](2026-12-22-w01-session-record.md)).

On 2026-12-22 the owner approved, for the night, "your working through plans and
tranches that go to plan and don't require critical decisions towards 1.0, as long as
we can preserve work, avoid substantial tech debt, and not use exceptional resources."
The coordinator reads this as at most two corrections and six launches a session, with
landing on local `main`. A product decision, or a push of `main` after W01, waits for
the owner.

L01 closed as finished that night, after two launches and no correction, and landed on
local `main` ([record](2026-12-22-l01-session-record.md)). The tests of each rule moved
to their layers in def5037, without a session, as the owner had allowed "if they're fully
checked with mutants".

A01 closed as finished on 2026-12-23, after five launches and one correction. The owner
read its change to `src`, approved two changes that were not in its task, and approved
landing and pushing it ([record](2026-12-23-a01-session-record.md)).

On 2026-12-23 the owner approved the session on real Windows
([W02](2026-12-23-w02-real-windows-task.md)): one Codex task review, then at most six paid
launches and two corrections, with each round tested through the temporary branch
`probe/windows-names`. If it passes without a decision from the owner, the approval also
covers closing, landing, pushing `main`, deleting that branch, and closing issues 1 and 3 to 6.

W02 closed as finished on 2026-12-23, after six launches and both corrections, and landed
under that approval ([record](2026-12-23-w02-session-record.md)).

On 2026-12-23 the owner agreed to split the public API into
[A02](2026-12-23-a02-nesting-and-roots-task.md) and
[A03](2026-12-23-a03-public-api-task.md), and approved A02: one Codex task review, then at
most five paid launches and one correction, with each round tested through the temporary
branch `probe/a02`. The owner reads the change to `src` before the first paid review. If the
owner approves the code and everything passes, the approval also covers closing, landing,
pushing `main`, deleting that branch and closing issue 8. A03 is not approved yet.

A02 closed as finished on 2026-12-23, after five launches, and landed with the owner's
approval ([record](2026-12-23-a02-session-record.md)). The same day the owner moved the
adapters for Effect, fp-ts and neverthrow, and the full integration in the Skills
repository, to after 1.0.

On 2026-12-23 the owner approved A03: one Codex task review, then at most seven paid launches
and two corrections, with each round tested through the temporary branch `probe/a03`. It closed
as finished that day, after four launches and one correction, and landed under that approval
([record](2026-12-23-a03-session-record.md)).

On 2026-12-23 the owner approved A04: one Codex task review, then at most seven paid launches
and two corrections, with each round tested through the temporary branch `probe/a04`. It closed
as finished on 2026-12-24, after six launches and two corrections, and landed under that approval
([record](2026-12-24-a04-session-record.md)).

On 2026-12-24 the owner approved N01, the npm package: one Codex task review, then at most six
paid launches, of which two may be corrections, with each round tested through the temporary
branch `probe/n01`. It closed as finished that day, after five launches and both corrections, and
landed with the owner's approval ([record](2026-12-24-n01-session-record.md)).

On 2026-12-24 the owner approved G01, how a refusing gate ends: no task review, and at most four paid
launches, of which one may be a correction, with each round tested through the temporary branch
`probe/g01`. It closed as finished that day, after four launches and the correction, and landed with
the owner's approval ([record](2026-12-24-g01-session-record.md)).

## Cost

Expect three to five launches a slice: a task review, an implementation,
one or two reviews, and a correction if needed.
