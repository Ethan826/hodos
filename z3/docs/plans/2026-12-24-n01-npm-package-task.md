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

1. Build the library to `dist` with the TypeScript compiler. Each module that `src/facade/index.ts` needs, directly or
   through another module, gives one JavaScript file and one declaration file. That includes modules with types only.
2. Describe the package in `package.json`: one entry point, and only `dist`, `README.md`, `LICENSE` and
   `package.json` in the tarball (the archive that npm publishes).
3. Add a gate test that packs the library, installs the tarball in an empty project, and uses it there.
4. Make the layer gate refuse every package that a file in `src` imports. The existing rule that Runtime may import
   Node's built-in modules stays as it is.
5. Take the samples of the cost tests in turn, as "Cost samples" below describes.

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
entry point, and its task will add one. The lint, and not this gate, refuses dynamic imports, and that does not change.

**Gate test.** It copies `package.json`, both configurations, `src`, `README.md`, `LICENSE` and `tools/prose` to a
temporary folder, links `node_modules` there as a junction, and plants a stale file, `dist/domain/removed.js`. It packs
the copy without building it first, so the test depends on `prepack` and on the emptying of `dist`. It never writes in
the repository. It installs the tarball with `bun add --offline` in a second folder.

**Cost samples.** On 2026-12-24 the test "parse refusal grows linearly for late" failed on `windows-11-arm`, in run
51590944773. The medium size took 625,000 microseconds, and the limit was 622,000. The large size took 1.95 times the
medium one, as linear work does, but the whole test took twice its usual time: the machine became slow after the small
samples. `growthSamples` takes three samples of one size before it starts the next size, so a slow machine looks like
growth. It must measure the three sizes in turn, three times. Each size then has a sample from outside any slow time of
up to six samples in a row. No limit, size or number of samples changes.

## Rulings

1. (Owner, 2026-12-23) 1.0 has the main entry only, built file by file, so that later entries can share one copy of
   the core.
2. (Coordinator) No source maps, and no TypeScript source in the tarball. The declaration files keep the comments, so
   an editor shows them. Either can be added later without breaking a user.
3. (Coordinator) `moduleResolution: "node10"` and CommonJS builds are not supported. TypeScript 6 deprecates the
   first. Node 24, the oldest version that `engines` allows, loads an ES module with `require`.
4. (Coordinator) The oldest supported TypeScript is 5.4, because the declarations use `NoInfer`. The repository has only
   6.0.3, so the coordinator checks the final tarball with 5.4 and 7.1. The gate test uses 6.0.3.
5. (Coordinator) The gate test installs with Bun, which every runner has. npm and Bun packed the same list of files.

## Promises to test

| Promise | A change that must make a test fail |
| --- | --- |
| The tarball has the files that the entry needs, `LICENSE`, `README.md`, `package.json`, and nothing else | `files` also lists `tools/prose`. The build includes all of `src`. Declarations are turned off |
| Packing builds the library from nothing | `prepack` is removed. `build` no longer empties `dist`, and the stale file is packed |
| `exports` has exactly one entry, with `types` first. The package has none of the fields `dependencies`, `peerDependencies`, `optionalDependencies`, `bundledDependencies` and `bundleDependencies` | A second entry is added. `types` is removed. `types` comes after `default`. A peer dependency is added |
| Node refuses an import of a file inside the package that exists, with `ERR_PACKAGE_PATH_NOT_EXPORTED` | That file is added to `exports` |
| The installed library prints the right path on Node and on Bun | After the build, one `./posix.js` in `dist/facade/index.js` becomes `./posix.ts`. Both must fail |
| Right code compiles under `nodenext` and `bundler`, and an append across targets gives the error TS2769 on its line | After the build, `dist/features/append.d.ts` gets an overload that takes any two values |
| No file in `src` imports a package, and facade tests may still import Effect | The exception covers `src` again. The exception is removed for tests |
| A machine that is slow for any six samples in a row shows no growth | The samples of one size are taken together, as today |

On the copy, each of these changes made a test or a gate fail for the reason given, and without them the whole check
passed with 1,502 tests on macOS and on the four runners, in GitHub run 51591997888. The test for `exports` compares text, because `deepEqual` ignores the order of keys.

## Existing tests that change

In `tools/gates/layer-gate.test.ts`, the rows for `effect` and `effect/Combiner` say that the facade may import them.
They must say that no layer in `src` may. The same rows also build the corrected project of 20 other cases, which moves
the import into `src/facade`. The change to the two rows corrects those too. `test-tree.test.ts` stays as it is.

In `tools/gates/cost-sample.test.ts`, the last test states the order of the nine samples. It must state the new order.

## Documentation that changes

`docs/architecture.md` says that the facade may import Effect, in the list of what the layer gate refuses. Replace
that item with this text:

> - an import of anything outside the layers, except Node's built-in modules in Runtime

Add this section before "Vendored skills":

> ### Package gate
>
> A gate test packs the library as npm would, installs the tarball in an empty project and uses it there. It fails when
> the tarball has a file that the entry point does not need or lacks one that it does, when the package has a second
> entry point or a dependency, and when the installed library does not run on Node and Bun or does not type-check. It
> uses only the TypeScript version that the project pins.

The coordinator has reviewed this wording, so the implementer does not need the prose review skill. Wrap the lines as
the page does, and change no other sentence.

## Rules

- Do not change `src`, `README.md`, `vision.md`, `AGENTS.md`, `docs/research.md`, `docs/plans`, `tools/vendor`, `.claude/skills` or
  `bun.lock`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries.
- Install nothing from the network, make no commit, and publish nothing. The worktree has every dependency.
- Leave the `check` script as it is, since a gate test reads its end.

## Done when

The implementer's work is complete when `bun run check` passes on macOS with none skipped, each change in the table
has been seen to fail, and the handoff is written. The final message says "Work incomplete" only if the implementer
stopped before that. The handoff is the final message. It lists each file changed and why, each command with its exit
code, and each failure shown. The runs on GitHub are the coordinator's, who pushes a copy of the tree to `probe/n01` with
a workflow that runs on that branch.

## Task review

Codex reviewed this task on 2026-12-24 (my1kq3ss-csj8y) and made twelve findings. F1 and F2 ask for nothing. The
coordinator settled the others in the text above. One part of F8 is refused: the test does not state the values of
`private` and `version`, because the release changes both.
