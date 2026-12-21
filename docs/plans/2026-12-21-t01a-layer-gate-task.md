# T01a: layer and dependency graph gate

Read `AGENTS.md`, `docs/architecture.md` and `architecture.layers.json`
first. The program plan is
`docs/plans/2026-12-21-t01-rigor-adoption-plan.md`.

## Problem

`docs/architecture.md` says which layer may import which. Nothing enforces
it. On the seed, `src/domain/layer-gap.ts` holding
`import "../facade/index.js"` passes `bun run check`. So does a type error
in a file under `tools/`, because `tsconfig.json` includes only `src` and
`test`.

## Task

Add a gate, run by `bun run check`, that fails when a source file breaks
the layer table, when the core imports any package or platform module, or
when a source file escapes the scan. Type-check the gate itself.

Use dependency-cruiser 18.9.1 through its public interface to parse and
resolve imports. The coordinator has already installed it, with
`@types/node` and `effect` 4.2.1.

## Input domain

- Source files are regular `.ts` files at `src/<layer>/**`, where
  `<layer>` is a key of `architecture.layers.json`.
- Anything else under `src` fails with its path and a reason: another
  extension, `.d.ts`, a symbolic link, a file directly in `src`, an
  undeclared layer directory.
- Declared layers with no directory yet are legal. The seed has only
  `facade`.
- `src/facade/index.ts` must exist and be scanned.

## Rulings (settled)

1. Owner, 2026-12-21: use what exists now, and do not wait for the Skills
   profile.
2. Coordinator: `architecture.layers.json` is the only place the gate
   reads layer edges from. A layer may also import itself.
3. Coordinator: the file cannot express one approved restriction. Format
   may import only types from Features (`docs/architecture.md`). State
   that edge once, as named data in the gate, citing the document.
4. Coordinator: outside `src`, Runtime may import Node built-in modules
   and the Facade may import `effect`. Every other package or platform
   import from `src` fails, type-only imports included.
5. Coordinator: judge the JSON report, never the exit code. The exit code
   is the error count and wraps at 256.
6. Coordinator: the set of source files dependency-cruiser scanned must
   equal the gate's own inventory of `src`. Without TypeScript the tool
   scans 0 modules and exits 0.
7. Coordinator: unresolved imports and import cycles fail.
8. Coordinator: a dynamic import with a computed argument is out of scope
   here. T01b bans dynamic imports by lint. Document the gap.
9. Coordinator: gate code and tests are TypeScript under `tools/gates/`,
   run by Node 24 or later with `node` and `node --test`, so they need no
   Bun and no build step.

## Tests

Tests build small projects in temporary directories and run the gate on
them. Each failing row asserts the reported file, target and rule, and has
a corrected twin that passes.

| Fact | Counterexample the test must catch |
| --- | --- |
| Every ordered pair of the six layers, self-imports included, is judged as approved | A gate that only checks Domain. The test holds its own literal copy of the 36 verdicts and does not read the JSON file |
| Format to Features passes for types and fails for values | A gate that ignores whether an import is type-only |
| The spelling of an import does not matter: side-effect, `import type`, inline `import("...").T`, re-export, literal dynamic import, `import =`, triple-slash reference, indirect relative path | A gate that matches import text |
| A comment or string holding an import gives no report | A gate that searches source text |
| Domain and Features fail on an npm package, `node:path`, `path`, and a type import from `effect/Combiner` | A gate that bans only `node:` specifiers or ignores types |
| Runtime may import `node:path`; the Facade may import `effect` and `effect/Combiner` | A gate whose resolver cannot read package `exports` |
| The Facade fails on another npm package | A gate that allows every package outside the core |
| An unresolved import and a cycle each fail | A gate that drops edges it cannot resolve |
| Each illegal file kind in "Input domain" fails, even with no imports | A gate that sees only files with edges |
| A missing `src/facade/index.ts` and an empty `src` fail | A gate that passes when nothing is scanned |
| 256 violations fail | A gate that trusts the exit code |
| A report that scans fewer files than the inventory fails | A gate that trusts the tool's own count |
| A malformed layer table fails: unknown layer name, non-array value, invalid JSON | A gate that treats a bad table as no rules |

## Rules

- No runtime dependency, no path implementation, no change under `src`.
- Do not edit `AGENTS.md`, `architecture.layers.json`, `vision.md`,
  `docs/research.md`, `bun.lock`, or the dependencies in `package.json`.
  Scripts in `package.json` are in scope.
- No casts, non-null assertions, suppression comments, or skipped tests.
- Install nothing and make no commit.
- Keep the existing baseline and `tsc` steps in `check`.

## Done when

- `bun run check` runs the baseline, both compilations, the gate tests and
  the gate on the real tree. The tools compilation covers every file in
  `tools/gates/` under the same strict options as `tsconfig.json`.
- The gate prints the number of files and edges it scanned.
- `docs/architecture.md` says what the gate enforces and what it misses.
  `README.md` names the command.
- The handoff lists each command run with its exit code, and each one that
  could not be run.

The coordinator then runs `bun run check` in the worktree and in a fresh
export, and plants the Domain-to-Facade import and a type error in
`tools/gates/` to see the full command fail.
