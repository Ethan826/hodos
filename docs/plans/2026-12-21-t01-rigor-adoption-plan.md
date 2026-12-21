# T01: engineering gates for Hodos

Status: approved by the owner on 2026-12-21. T01a is under way.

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
   reading `_tag` and on `.length`. See "Owner question".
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
| T01b | Vendored Skills bundle and Tarlatan limits with a digest lock, the dependency-free lint profile, the recursion audit, and must-fail fixtures for each. |

T01a comes first because it closes the observed gap and needs nothing from
Skills. Substantive Domain code waits for both.

The TSDoc gate waits for the first exported declaration. The seed has
none, so the gate would have nothing to check.

### T01b outline

- Copy the bundle byte for byte. Record the commit and every SHA-256 in a
  lock outside the bundle directory, and verify before importing.
- Pass Domain and Features as `coreLayers`. Remove exactly the one
  Effect-only object, and throw unless exactly one matches.
- Add bans the removal or the bundle leaves open: `Set`, `Map`, `WeakSet`
  and `WeakMap` in the core, and every dynamic import in `src`.
- Ban platform access that uses no import. In Domain, a triple-slash `lib`
  reference, `declare global` and `globalThis` all pass the T01a gate and
  `tsc` (observed 2026-12-21).
- Run ESLint with `--max-warnings 0`, and the recursion audit with an
  empty approvals file.
- Add `@typescript-eslint/switch-exhaustiveness-check`.
- Prove with a must-fail fixture that a dropped promise is reported in a
  test file. `fc.assert` in fast-check 5 returns one.
- Prove each rule family with a must-fail fixture and a corrected twin.
  Prove the lock with an altered, a missing and an extra file.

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

## Owner question (needed before T01b)

The bundle bans reading `_tag` and `.length` everywhere, and its suggested
replacements are Effect functions. A dependency-free core has to
discriminate its own unions.

Recommendation: in Domain and Features, allow `_tag` only as a `switch`
discriminant, checked for exhaustiveness, and allow `.length`. Both bans
stay elsewhere. The alternative is a discriminant with another name, which
would make the Effect adapter translate every error.

## After T01

The first path-code slice follows the
[path core evidence plan](2026-12-21-path-core-evidence-plan.md).

## Moving to the shared profile

When Skills releases the dependency-free profile, a new slice replaces the
vendored bundle and the local adjustments. It keeps the Hodos fixtures and
requires them to pass unchanged before any gate here is removed.

## Done when

- T01a and T01b have closed with a standing gate review.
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

## Cost

Expect three to five launches a slice: a task review, an implementation,
one or two reviews, and a correction if needed.
