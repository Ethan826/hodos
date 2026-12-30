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
the layer table, when a source file imports anything it is not allowed to,
or when a source file escapes the scan. Type-check the gate itself.

Build it in three parts:

- An inventory of the files under `src` and `test`, read from the
  filesystem.
- The import graph, from the `cruise` function of dependency-cruiser
  18.9.1. The coordinator has installed it, with `@types/node` and
  `effect` 4.2.1.
- A pure function from the layer table, the inventory and the graph to a
  list of findings. It reads no files, so tests can hand it any graph.

## Input domain

- Source files are regular `.ts` files at `src/<layer>/**`, where
  `<layer>` is a key of `architecture.layers.json`.
- Anything else under `src` fails with its path and a reason: another
  extension, `.d.ts`, a hidden file, a symbolic link to a file or a
  directory, a file directly in `src`, an undeclared layer directory. One
  exception: a regular file named exactly `.DS_Store` is skipped, because
  Finder creates it and git ignores it.
- Declared layers with no directory yet are legal. The seed has only
  `facade`.
- `src/facade/index.ts` must exist and be in the graph.
- Any file under `test` fails, apart from `.DS_Store`. See ruling 10.

## Rulings (settled)

1. Owner, 2026-12-21: use what exists now, and do not wait for the Skills
   profile.
2. Coordinator: `architecture.layers.json` is the only place the gate
   reads layer edges from. A layer may also import itself.
3. Coordinator: the file cannot express one approved restriction. Format
   may import only types from Features (`docs/architecture.md`). State
   that edge once, as named data in the gate, citing the document. The
   gate cannot tell a result type from another type, so the document
   lists that as a gap (F12).
4. Coordinator: type-only means the import leaves nothing at runtime.
   `import type`, `export type ... from` and `import("...").T` qualify.
   dependency-cruiser marks the first two `type-only` and the third
   `type-import`; accept either mark (F3).
5. Coordinator: refuse, anywhere in `src`, an import or export
   declaration whose named specifiers are all marked `type` inline, such
   as `import { type X } from`. Under `verbatimModuleSyntax` it still
   loads the module at runtime, and dependency-cruiser marks it
   `type-only`. Find it with the TypeScript parser. Refuse triple-slash
   `path` references too (F3).
6. Coordinator: every import target must be one of three things: a file in
   the inventory that the layer may import, a Node built-in module
   imported by Runtime, or the package `effect` or one of its subpaths
   imported by the Facade. Everything else fails, type-only imports
   included. That covers a relative path that leaves `src`, which
   dependency-cruiser reports as an ordinary `local` import (F1, F2).
7. Coordinator: judge each edge in the graph. Do not use
   dependency-cruiser's rules, its `exitCode` or its `summary` for the
   verdict (F4).
8. Coordinator: the source files in the graph must equal the inventory.
   Without TypeScript the tool scans 0 modules and reports no problem.
9. Coordinator: unresolved imports and import cycles fail, cycles inside
   one layer included (F5).
10. Coordinator: `docs/architecture.md` requires the same directions for
    layer-local tests, and no such test exists. Until the tranche that
    adds the first one also adds its rules here, any file under `test`
    fails (F6).
11. Coordinator: a dynamic import with a computed argument is out of scope
    here. T01b bans dynamic imports by lint. Document the gap.
12. Coordinator: gate code and tests are TypeScript under `tools/gates/`,
    run by Node 24 or later with `node` and `node --test`, with no build
    step. They get their own compiler configuration: the strict options of
    `tsconfig.json`, plus `types: ["node"]`,
    `allowImportingTsExtensions` and `erasableSyntaxOnly`. The root
    configuration keeps `types: []`, so that `src` sees no Node globals.
    Do not set `skipLibCheck`; the coordinator saw a file importing
    `cruise` compile without it (F9).
13. Coordinator: a finding holds a rule name and a path, and a target when
    it concerns an import. A bad layer table or an empty inventory reports
    the rule and the path of the table or directory (F11).

F-numbers are findings of task review mxxtf2e6-wovyec.

## Tests

Graph tests build small projects in temporary directories and run the
whole gate on them. A project that needs a package gets a small stub in
its own `node_modules`, with real files and no links. The `effect` stub
declares its subpaths through `exports`, as the real package does (F8).
Each failing row asserts the exact findings and has a corrected twin that
passes.

| Fact | Counterexample the test must catch |
| --- | --- |
| Every ordered pair of the six layers, self-imports included, is judged as approved | A gate that only checks Domain. The test holds its own literal copy of the 36 verdicts and does not read the JSON file |
| Each of the six layers against each of `effect`, `effect/Combiner`, another npm package, `node:path` and `path` is judged by ruling 6, as a value and as a type import | A gate that lets every layer outside the core import built-ins, or lets Runtime import packages |
| Format to Features passes for each spelling in ruling 4, and fails for a value import and for a file that has both | A gate that accepts only the `type-only` mark, or that merges a file's two edges |
| Each spelling refused by ruling 5 fails, for import and export; a declaration mixing a value and an inline `type` passes where a value import is allowed | A gate that trusts the `type-only` mark |
| From Domain to Facade, every spelling fails: side-effect, `import type`, `import("...").T`, re-export, literal dynamic import, `import =`, indirect relative path | A gate that matches import text |
| A comment or string holding an import gives no finding | A gate that searches source text |
| A relative import of a file in `tools`, of `package.json`, and of a file inside `node_modules` each fail | A gate that judges only edges between layers and edges marked as packages |
| An unresolved import fails | A gate that drops edges it cannot resolve |
| A cycle between two Domain files fails | A gate with no cycle rule |
| Each illegal file kind in "Input domain" fails, even with no imports; `.DS_Store` passes; a directory or link of that name fails | A gate that sees only files with edges, skips dotfiles, or follows links |
| Any `.ts` file under `test` fails | A gate that scans only `src` |
| A missing `src/facade/index.ts` and an empty `src` fail | A gate that passes when nothing is scanned |
| Given a graph missing one inventoried file, the pure function fails and names it; likewise a graph with an extra file, and an empty graph | A gate that trusts the tool's own scan |
| A malformed layer table fails: unknown layer name, missing layer, duplicate entry, non-array value, invalid JSON | A gate that treats a bad table as no rules |

## Rules

- No runtime dependency, no path implementation, no change under `src`.
- Do not edit `AGENTS.md`, `architecture.layers.json`, `vision.md`,
  `docs/research.md`, `tsconfig.json`, `bun.lock`, or the dependencies in
  `package.json`. Scripts in `package.json` are in scope.
- No casts, non-null assertions, suppression comments, or skipped tests.
- Install nothing and make no commit.
- Keep the existing baseline and `tsc` steps in `check`.

## Done when

- `bun run check` runs the baseline, both compilations, the gate tests and
  the gate on the real tree. The tools compilation covers every file in
  `tools/gates/`.
- The gate prints the number of files and edges it scanned.
- `docs/architecture.md` says what the gate enforces and what it misses.
  `README.md` names the command.
- The handoff lists each command run with its exit code, and each one that
  could not be run.

The coordinator then runs `bun run check` in the worktree and in a fresh
export, and sees the full command fail on each of three plants: the
Domain-to-Facade import, an `effect/Combiner` import in Domain with the
real package, and a type error in `tools/gates/`. The same Effect import
in the Facade must pass the gate; the root compilation fails on Effect's
own declarations, which the adapter tranche settles.
