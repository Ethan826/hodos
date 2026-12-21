# T01 — Shared rigor and decision-core foundation

Status: owner-approved direction, 2026-12-21; awaiting the shared
producer release and a task review at the admitted bundle. No coding
session has been opened for T01.

**Owner decision (2026-12-21):** “Agreed. Let's add the dependency-free
TypeScript lint profile to the Skills repo's rigor plan and make Hodos
its first consumer.”

The decision is recorded in the Skills
[central rigor plan](../../../../skills/docs/plans/2026-12-18-central-rigor-plan.local.md#dependency-free-typescript-lint-profile-hodos-pilot)
and its execution record as S09b (rigor-typescript-core-profile),
with the resolved architecture subset from S12. These links are
provenance for the owner; the delegated task will receive local,
pinned artifacts. Hodos is the first external consumer of that profile.
The producer must land before T01 can be executed; the exact task,
bundle identity and release pin still require review.

**Goal:** establish the strongest applicable shared TypeScript engineering
gates and enforce Hodos's approved layer boundaries before substantive
path-algebra code is added.

**Architecture:** Hodos is the first consumer of the Skills repository's shared
dependency-free TypeScript lint profile. Its project-owned policy describes the application facts and
the six approved layers. Shared checks retain their authority and
implementation in Skills, with exact versions and integrity evidence
pinned in Hodos. The platform-neutral path core has no Effect dependency.

**Spec:** [vision](../../vision.md),
[decision-core architecture](../architecture.md),
[research and twelve approved rulings](../research.md), and
[approved layer table](../../architecture.layers.json).

## Global Constraints

- Preserve the twelve accepted design decisions. The seed at Hodos commit
  899d8ed remains the accepted product baseline.
- Domain and Features have zero runtime dependencies, including Effect.
  Optional Effect 4 integration belongs in the facade. Apply the strongest
  applicable generic rules across the core, and Effect-specific API rules
  where their subject exists.
- Use Skills as the authoritative producer. No Hodos-only fork of the
  shared lint policy, no duplicate architecture checker to compete with
  the already planned producer's compiler-backed graph check, and no
  reliance on an unpublished/in-flight working-tree artifact.
- Use exact tool pins and a committed Bun lock. TypeScript 6.0.3 is already
  pinned and matches the current Skills lint toolchain.
- No weakening, suppression, stale allowance, ignored source directory,
  or green-by-missing-inventory path. Tests, tooling and the facade are
  subject to the applicable rules, with synthetic negative fixtures
  classified separately and verified by their fixture runner.
- The check supplies evidence of its own actual scope. A syntax/import
  gate alone proves neither semantic purity, termination of every possible
  program, nor the correctness of Hodos's path algebra.
- The authoritative Hodos command stays `bun run check`. The Tarlatan
  configuration already runs that command on a fresh export after an
  offline frozen installation.
- All dependency installation, trusted bundle selection and any changes to
  protected instructions or Tarlatan configuration belong to the owner or
  coordinator, before the coding session. An implementation agent works
  only on the task's admitted files and does not install dependencies,
  change its check policy, or launch a separate agent.

## Verified starting state

The Hodos seed has exactly one TypeScript production entry,
`src/facade/index.ts`, exporting nothing. Its check currently runs the
vendored agent baseline and TypeScript compilation only. Both gates pass.

A temporary export of commit 899d8ed with the additional file
`src/domain/layer-gap.ts` containing
`import "../facade/index.js"` still passed the existing check.
The installed TypeScript 6.0.3 parser identifies the statement as an
ImportDeclaration and its module resolver resolves it to
`src/facade/index.ts`. This is direct evidence of the missing
decision-core import-direction gate. The owner checkout was untouched.
The new check must catch this regression at the expected reason and
allow the corresponding legal edge.

Hodos is bound to Tarlatan 0.3.15, with no open session. The current
Hodos target config uses `bun run check`; the seed passed the configured
fresh-tree setup and check. No agent launches are part of this plan.

## Provenance and reuse

The local Skills central-rigor plan
(`docs/plans/2026-12-18-central-rigor-plan.local.md`) records the owner
decision to adopt maximum applicable rigor, centralize checks in Skills,
and eventually produce a compiler-backed architecture gate in its
semantic and architecture tranche. Hodos should be a dependency-free
TypeScript consumer of that work, potentially an early pilot.
The producer's recursion-rule work is released; named identity/string
concatenation rules are also in development. These are two distinct
sources of evidence and must not be confused.

The following sources were inspected in the Desktop repositories and
Desktop/projects directory. Revision names identify the inspected local
checkouts and are provenance only. The delegated Hodos task must receive
the pinned artifacts and fixture material in its own worktree; it must
not require agents to read a sibling project's private working tree.

| Source and inspected revision | Reusable evidence | Hodos adoption decision |
| --- | --- | --- |
| Skills, release v4.1.0 at 32c9edd | Reference Effect 4 lint bundle, stack-safety admission and audit, typed parser checks, locked inventory, must-fail corpus at checks/effect-v4-lint | Pin the released recursion and generic rule implementations when supplied through the common consumer interface. Preserve their complete bundle integrity and fixture coverage. |
| Skills, in-flight rigor-identities at 3dcd0f7 | S09a1 identity literals and S09a2 typed string concatenation task in flight. The working tree is not the release. | Adopt the named-identity and composition checks from a reviewed release with dependency-independent diagnostics; do not use an in-flight pin or local copy. |
| Skills readable-functional-code, tsdoc/tsdoc-gate.ts and checks/readable-functional-code-tsdoc | Existing documentation gate and fixture harness | Adopt the released gate when checking actual declarations; pin an applicable-declaration inventory so an empty facade is not falsely counted as documented API. |
| Tarlatan 33d3402, eslint.rules.layers.js, eslint.limits.rules.js, eslint.limits.measures.js, eslint.rules.syntax.js | Approved six-layer graph, quantitative structural/width rules and source-hygiene checks | Reuse via Skills's shared producer. The existing string-pattern layer matcher is a useful baseline but cannot establish a resolved graph. |
| Durable Effect 404ea82, scripts/style-gate.ts, scripts/style-gate.test.ts and scripts/tsdoc-gate.test.ts | TypeScript AST-based structural gate with malformed/empty input, exact failure locations, suppression cases, and checker mutants. Includes stronger applicable metrics such as logical branches and parameter bindings. | Bring the stronger intended budget semantics into the shared profile along with corresponding controls. Preserve its test method, not a forked Hodos copy of the style policy. |
| Trailmapper 12db420, tools/checks/offline-{syntax,resolve,graph}.mjs and their tests, tools/checks/src/Checks/Layers | Compiler parsing, syntactic import/export and loader recognition, unresolved dynamic imports, runtime reachability and layer controls | Reuse upstream parser/graph mechanisms. Generalize destination resolution for Hodos's TypeScript NodeNext graph and declared layer facts; do not import unrelated mobile/offline product policy. |
| Waxwing 21833a88, scripts/structure-modules.mjs, scripts/trusted-surface.mjs, scripts/width.mjs, scripts/verify.mjs | Closed capability/import set, internal constructor surface protection, exact structural limits and phase/fixture inventories | Apply language-independent boundaries and their evidence pattern. PureScript-specific syntax and semantic rules do not apply. |
| Heddle ab0662b, eslint.config.js, eslint.layers.json, tools/lint-check, proof checks | Existing Skills bundle consumer with pinned integrity, shared layer configuration, proof controls and self-tests | Reuse pinned-consumer pattern. Its mandatory Effect dependency and grammar-specific proofs are not Hodos core rules. |
| Fourth Out 5ad4613, eslint.config.js, eslint.layers.json, engine command and TSDoc checks | Existing reference config consumer using layered configuration and strict lint exits; closed vocabularies and declaration checks | Reuse consumer wiring and vocabulary controls once Hodos has its actual vocabulary. No baseball-specific rules. |
| Pinnule e6a9c99, project check commands; LSAT Chapel Hill 2268562, eslint-fp-rules.js and API/web configs | Independent style and functional rules and exact verification controls surveyed by central rigor | Keep their applicable stronger semantics in the central inventory. App, database, deployment and other domain-specific checks are inapplicable to the Hodos seed. |

### Compatibility finding

The released Skills Effect bundle does not yet define a separate
dependency-free core profile. Its buildConfig applies Effect-native
replacement rules to the core (native collection and string methods,
Effect Option/Schema idioms and related bans). The layer import rule
matches directory names in textual specifiers and bans specified
platform imports; it is not a compiler-resolved destination allowlist.
Its own documented blind spots confirm this. Using an empty core layer
list, selectively switching off rules in Hodos, or installing Effect as
a mandatory Hodos runtime dependency would violate the accepted design.

The required producer prerequisite is a versioned, dependency-free
TypeScript profile or a published composition of shared generic rule
families, including a resolved-layer check. Rule applicability must be
explicit and covered by producer fixtures. The same shared profile can
then apply the additional Effect rules to Hodos's optional adapter.
The producer slice and first consumer are now approved. Its exact task,
release and pin still require review. Do not interrupt its existing S09a work or treat that branch as a
published bundle. If compatible reusable artifacts already exist by
the time this tranche is admitted, pin those and skip producer work
that they demonstrably satisfy.

## T01 scope and responsibilities

Split this into a producer prerequisite and one consuming tranche.
No path segment or root implementation is in T01.

### Prerequisite — Skills producer readiness

The Skills project owns S09b and the necessary S12 subset. Hodos is the
first profile consumer and supplies its
approved layer table plus the counterexamples listed below.

The producer must supply an admitted, offline, immutable bundle with:

1. A dependency-independent subset of the generic TypeScript structural,
   totality, suppression, readability and recursion checks; Effect API
   rules separately applicable to Effect modules.
2. Compiler-resolved import/export graph inspection including TS type
   edges and relevant runtime/module-resolution forms, a closed layer
   vocabulary, core external import allowlist, and source/test inventory.
3. Existing independent TSDoc/prose and agent-baseline assets where
   applicable. Preserve the strongest tested rule semantics rather than
   substituting one weaker measurement for a stronger one on a shared name.
4. A documented command interface, exact tool pins, a manifest and
   independently trusted release hashes, must-fail and passing fixtures
   and reported rule inventories. No silent best-effort skip.

This is producer work already contemplated by central rigor's
common-harness, readability and architecture tranches. Any remaining unshipped rule is recorded against the agreed Skills
producer prerequisite; schedule and review the exact release work through
the existing coordination process. Hodos must not claim maximum-rigor
adoption on the basis of an unreviewed local adaptation or a partial lint
pass.

### Task — Hodos pinned consumer adoption

Once the prerequisite is available, freeze the exact release, entrypoint,
tool versions and hashes in the executable Tarlatan task (use the current
published interface rather than inventing a command name).

**Files:** the specific bundle paths depend on the producer's released
format. Hodos owns the consumer manifest/lock, package and lockfile
wiring, test fixtures and verification evidence. The expected touched
project files are `package.json`, `bun.lock`,
`docs/architecture.md`, `README.md`, plus consumer policy and
gate-test files beneath a dedicated, versioned tooling directory.
The owner-approved `architecture.layers.json`, baseline rule bytes,
vision and research are inputs. Any protected-file or trusted-policy
edit is coordinator work, not a Tarlatan implementer duty.

- [ ] Record the selected upstream release and actual installed tool
  versions, rule applicability and immutable bundle hash, plus the
  effective six-layer table and exact dependency directions.
- [ ] Record the source, test and tooling file inventories. The current
  production scan must discover `src/facade/index.ts` as a named
  member, with a minimum of one file. Unclassified additions fail.
- [ ] Freeze the layer-matrix and semantic negative controls described
  below, run them against the existing seed (RED where not covered),
  and preserve the exact output.
- [ ] Apply the shared checks through their supported public interface.
  No project-local rewrite of their logic; only Hodos's domain facts,
  entrypoints, permitted dependencies and fixture expectations configure
  them.
- [ ] Wire the full required routine suite into `bun run check`,
  including check-integrity controls and the existing baseline and
  strict TypeScript compilation. Required lint phases use exact zero
  exit and zero unreviewed warnings; nothing is report-only by default.
- [ ] Run the unchanged producer fixtures and the Hodos-specific
  fixtures against the exact installed bundle. Include a checker
  mutant and corrected twins. Record actual rule IDs, observed
  diagnostic locations and exit codes.
- [ ] Verify the command in both the normal worktree and a fresh Git
  export with `bun install --frozen-lockfile --offline --ignore-scripts`.
  The owner/coordinator records the check and Tarlatan's typed result
  before a session can be accepted.
- [ ] Document what remains review-only and why, the applicability
  matrix, inventory floors and bundle upgrade procedure. Review the
  full candidate. The coordinator handles the reviewed local commit
  with explicit staged paths.

## Review Focus and required acceptance controls

These are semantic acceptance facts for the eventual task, independent
of the selected released checker's implementation. The task fixes its
exact diagnostic IDs and fixture paths against the admitted bundle.

| Fact | Distinguishing fixture/counterexample |
| --- | --- |
| Layer directions match the approved matrix | Generate every ordered pair of declared layers, including same-layer imports. A Domain to Facade import (the observed seed escape) must fail and a Features to Domain import must pass. Compare the permitted relation to an independent literal copy of the approved table in the test data; mutation of the checker or table cannot silently widen it. |
| Resolution governs, including types and actual reexports | Exercise relative aliases, extension-substituted NodeNext imports, type-only imports, type-position imports and reexports; a forbidden destination remains forbidden whatever its spelling. Format may refer to Features result types but may not depend on their runtime code. A comment and a string containing the same spelling produce no findings. |
| No hidden fall-through | An unexpected layer directory, deleted facade member, omitted tsconfig input, malformed or unresolved module, symlink or otherwise unclassified source and computed loader must fail with the relevant reason. An empty test inventory is permitted only for a root explicitly empty at seed; actual production inventory is never empty. |
| Core is dependency-free | An actual import from Domain or Features of both an ordinary third-party package and Node filesystem capability fails. The same supported Node platform import within Runtime succeeds. An appropriate Effect import at the optional facade boundary succeeds after the dependency is installed, without an Effect import from the core. |
| Generic totality and style rules apply | Fixtures for unchecked assertions and suppressions, partial/throwing core operations, recursion or unresolved supported call targets, mutable collection usage, and every selected structural budget fail at the corresponding rule. Boundary-specific handlers and legitimate non-mutating dependency-free primitives give green near misses. Use independently sourced maximum intended measurements for declaration length, decision nesting, branch count, binding count, file length, line width and callback nesting. |
| Fixture and policy integrity | Each violation has an exact diagnostic count/location and a corrected passing twin. Missing or empty required fixture inventory fails. A deliberately weakened checker that suppresses one violation makes the same tests fail. Harmless strings/comments do not trigger or satisfy semantic rules. |
| Authoritative wiring and immutable pin | Inject one supported violation into a temporary otherwise-identical source tree and require `bun run check` itself to fail; restore it and require a pass. A modified or missing vendored file, malformed lock, omitted mandatory rule, warning, or falsely successful subordinate command cannot sustain a passing verdict. |

The existing Hodos architecture's type and value rules (opaque
constructors, public facade contract, closed vocabularies and single
decoding) become independently tested with the first substantive
Domain implementation, because there are no such declarations in the
seed. Carry their gates forward before calling that tranche complete.
Actual platform I/O, URL/filesystem semantics, proof correspondence and
fast-check law tests are later Hodos product work. A graph gate cannot
prove those properties and must say so.

## Done when

- The Skills producer version and Hodos consumer lock are explicit and
  the selected applicable rules are admitted.
- All producer and Hodos fixture controls above pass, with exact
  rejection evidence and a checked nonempty production inventory.
- Hodos's authoritative check passes in a fresh export and refuses
  the planted invalid layer dependency. The Tarlatan check has a
  recorded successful outcome; its process exit alone is insufficient.
- Hodos code still has no runtime dependencies and no substantive path
  implementation.
- The handoff lists exact bundle identity, commands, observed counts,
  each remaining review convention and any upstream obligation that
  prevented full adoption. A missing required check blocks this tranche.

## Execution and cost

The Hodos consumer integration is one small Tarlatan tranche after
producer admission. Expect a task review, one implementation and the
review/gate cycle, roughly three to four fresh review/implementation
launches before corrections. The shared producer slice is approved in scope, with execution cost,
exact tasks and launches governed by the existing Skills program. Do not
start a Hodos implementation session on a draft with an unresolved
producer prerequisite.

The next Hodos tranche should establish the segment/target/endpoint
Domain vocabularies and smart constructors with proofs and property
tests, using the admitted gates from T01.
