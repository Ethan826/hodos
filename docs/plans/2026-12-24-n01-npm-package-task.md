# N01: build and pack the library for npm

Approved by the owner on 2026-12-24. Terms: one Codex review of this task, then at most six paid launches, of which two
may be corrections. Each round is tested on GitHub through a temporary branch, `probe/n01`. Closing the session,
landing and pushing `main` each need a separate approval.

Read `AGENTS.md`, `docs/code-style.md` and `docs/architecture.md` first. Load the skills `readable-functional-code`
(with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`.

## Problem

Hodos cannot be installed from npm. The repository has only TypeScript, and Node [refuses to run TypeScript inside
`node_modules`](https://nodejs.org/api/typescript.html#type-stripping-in-dependencies). A user needs JavaScript and
type declarations. No test installs the library as a user would.

The layer gate also has a hole. It lets any file in `src/facade` import Effect, the main entry included, but 1.0
promises a core with no dependencies.

## Task

1. Build `src` to `dist` with the TypeScript compiler, one JavaScript file and one declaration file for each module.
2. Describe the package in `package.json`: one entry point, and only `dist`, `README.md`, `LICENSE` and
   `package.json` in the tarball (the archive that npm publishes).
3. Add a gate test that packs the library, installs the tarball in an empty project, and uses it there.
4. Make the layer gate refuse every package that a file in `src` imports.

Publishing is not part of this task. `private` stays `true`, which makes `npm publish` refuse, and the version stays
`0.0.0`. The README keeps its present text until the release.

## Design

The coordinator built the task on a copy on 2026-12-24, and this section describes that trial.

**Build.** `tsconfig.build.json` extends the project's configuration, starts from `src/facade/index.ts` and writes to
`dist`, so it leaves out the modules that only tests use, such as the instances. There are 49 modules. The `build`
script empties `dist` first, because a file left from an earlier build would be published. `prepack` runs `build`,
and npm runs `prepack` [before it packs or publishes](https://docs.npmjs.com/cli/v11/using-npm/scripts).

**package.json.** `exports` has one entry, `.`, with `types` before `default`. Any other import, such as
`hodos-path/dist/domain/path.js`, fails in Node. `files` lists `dist`.

**Declaration files.** The compiler changes `./path.ts` to `./path.js` in JavaScript and leaves `./path.ts` in
declaration files. TypeScript 5.4 and later read them correctly, so nothing rewrites them.

**Layer gate.** The exception for Effect applies only to tests. The first adapter will need an exception for its own
entry point, and its task will add one.

## Rulings

1. (Owner, 2026-12-23) 1.0 has the main entry only, built file by file, so that later entries can share one copy of
   the core.
2. (Coordinator) No source maps, and no TypeScript source in the tarball. The declaration files keep the comments, so
   an editor shows them. Either can be added later without breaking a user.
3. (Coordinator) `moduleResolution: "node10"` and CommonJS builds are not supported. TypeScript 6 deprecates the
   first. Node loads the library with `require` since 22.12.
4. (Coordinator) The oldest supported TypeScript is 5.4, because the declarations use `NoInfer`.
5. (Coordinator) The gate test installs with Bun, which every runner has. npm and Bun packed the same list of files.

## Promises to test

| Promise | A change that must make a test fail |
| --- | --- |
| The tarball has the modules that the entry needs, in both forms, the three other files, and nothing else | `files` also lists `tools/prose`. The build includes all of `src`. Declarations are turned off |
| The package has one entry point and no dependencies | A second entry is added. A peer dependency is added |
| The installed library runs on Node and on Bun | Import paths are not rewritten to `.js` |
| It has types under `nodenext` and `bundler`, and an append across targets does not compile | `types` is removed from `exports` |
| No file in `src` imports a package, and facade tests may still import Effect | The exception covers `src` again. The exception is removed for tests |

On the copy, each of these nine changes made a test or a gate fail, and without them the whole check passed, with
1,500 tests.

## Existing tests that change

In `tools/gates/layer-gate.test.ts`, the rows for `effect` and `effect/Combiner` say that the facade may import them.
They must say that no layer in `src` may.

## Documentation that changes

`docs/architecture.md` says that the facade may import Effect, in the list of what the layer gate refuses. Correct that
item, and any other sentence there that this task makes untrue. Add what the new gate test checks.

## Rules

- Do not change `src`, `README.md`, `vision.md`, `AGENTS.md`, `docs/research.md`, `docs/plans`, `tools/vendor`, `.claude/skills` or
  `bun.lock`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries.
- Install nothing from the network, make no commit, and publish nothing.

## Done when

The implementer's work is complete when `bun run check` passes on macOS with none skipped, each change in the table
has been seen to fail, and the handoff is written. The final message says "Work incomplete" only if the implementer
stopped before that. The runs on GitHub are the coordinator's.

## What the trial did not cover

The trial ran on macOS only. On Windows, the quotes in the `build` script and `bun pm pack` have not been tried. The
first round on `probe/n01` will show whether they work.
