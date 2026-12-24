# E01: adapters for Effect, fp-ts and neverthrow

Approved by the owner on 2026-12-24. Terms: one Codex review of this task, then at most six paid launches, of which two may be corrections.
Each round is tested on GitHub through a temporary branch, `probe/e01`. The owner reads the work as it ships, so no launch waits for that. The
owner approves each of these separately: closing the session, the landing, and a push of `main`.

`AGENTS.md` names skills that are not in this worktree. Load `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total` and
`decision-core-architecture`, and leave the rest, the prose review included, to the coordinator. Read `AGENTS.md`, `docs/code-style.md`,
`docs/architecture.md` and [the design](2026-12-24-e01-adapters-design.md) first.

## Start from the spike

Run `git apply docs/plans/2026-12-24-e01-adapters-spike.patch`. It has working code for the whole task. Keep what is right, and finish it. You may
change anything in it. This is what the coordinator knows to be unfinished:

1. Many exports in `src/facade/fp-ts` and `src/facade/neverthrow` have no comment. The comments must be fit to publish and stand on their own.
2. `package.test.ts` has two lint errors. `layer-gate.test.ts` has no rows for `fp-ts` and `neverthrow`.
3. `layerPosix` and `layerWin32` are static members of a class. Show in a bundle that one of them leaves out the other system's reader. If they cannot, find a
   form that can, such as exported constants, and say so in the handoff.
4. Bundles are tested for Effect only.
5. The peer ranges, `^4.2.1`, `^2.16.0` and `^8.0.0`, were tried only at 4.2.1, 2.16.11 and 8.2.0. The coordinator tries the lowest version of each.
6. `src/format/native-systems.ts` repeats what `src/facade/native-paths.ts` builds. State it once, and let both use it.

## Rulings (settled)

1. (Owner, 2026-12-24) The three adapters are part of 1.0. A service for each system is supplied by the environment.
2. (Owner, 2026-12-22) The Effect adapter returns Effect's `Result`, keeps `_tag`, and has the names `PathFromString`, `SegmentFromString` and `ReducerAppend`. A schema
   reads with `parse`, and never with `parseLenient`. Its message shows the fields of the failure.
3. (Coordinator, 2026-12-24, told to the owner) fp-ts failures have `_tag`, and neverthrow failures have `code`.
4. (Owner, 2026-12-24) Writing a native path can fail, so it returns a result in every adapter.
5. (Coordinator) No rule on names, roots or spelling is in an adapter. An adapter turns results from one form into another.
6. (Coordinator) Each library may be imported only in its own folder and in tests of the facade. The main entry imports no adapter.
7. (Coordinator) The ban on a call of a call does not reach `src/facade/effect`. It stays everywhere else.
8. (Coordinator) `extension`, `segment` and the others keep the names of the main entry's throwing forms, and nothing in an adapter throws.

## Promises to test

| Promise | A change that must make a test fail |
| --- | --- |
| Every function of every adapter gives the answer of the main entry, on every target and on both systems, with each kind of failure | One adapter uses the lenient reader for `parse`. One function of one target gives another target's answer. A nested `reason` loses its `_tag` |
| Each adapter exports exactly the names of the design, with their exact types | A function is missing from one target. A failure type is widened |
| No function of an adapter throws, for any text | `segment` is the throwing form of the main entry |
| `Paths.layerPosix` and `Paths.layerWin32` supply their own system, and a program without one does not compile | The layers are exchanged |
| `PosixPathsProvider` spreads together with other services, and `Reader` dependencies combine | The key is a string that another service can use |
| `MonoidDirectory` and `ReducerAppend` obey the monoid laws and agree with `append`. `getEq` agrees with `equals` | The order of the two sides is exchanged |
| A schema decodes what it encodes, and refuses other anchors, ends and spellings | It reads with `parseLenient` |
| The main entry's bundle and declarations mention none of the libraries | `src/facade/index.ts` exports something of an adapter |
| A bundle of one adapter mentions neither of the other two libraries | One adapter imports another |
| The packed library works with none of the libraries installed, and each adapter gives `ERR_MODULE_NOT_FOUND` | A peer becomes a dependency |
| All entries share one core | An adapter is bundled by itself |
| Every import of an adapter loads in Node | `fp-ts/Either` in place of `fp-ts/lib/Either.js` |

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`, `README.md`, `docs`, `bun.lock`, or the development
  dependencies in `package.json`. They already have fp-ts and neverthrow.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries. The change to the lint in the spike is the only one allowed.
- No test loses a case. Install nothing in the project, make no commit and use no network. The package test installs its own tarball offline.
- You may run, as often as you like: `bun run check`, `node --test <files>`, `node_modules/.bin/tsc --noEmit -p <project>`,
  `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` and `git apply` of the spike.
- Await every `fc.assert`. Compare long lists to a boolean.

## Done when

Your work is complete when the list under "Start from the spike" is done, every promise has a test, `bun run check` passes with more than 1,624 tests and none
skipped, and the handoff is written. The spike is the starting point, so no test has to be seen failing before the code exists. For each new test, make the change
named in the table once, see it fail, and restore the file. The coordinator repeats this on a copy.

The handoff lists what you changed from the spike and why, and each command with its exit code. Work left to the coordinator (the runs on GitHub, the lowest
peer versions, the pages) goes under the heading "For the coordinator", and is no reason to write "Work incomplete".

## For the reviewer of this task

Read the spike as well as this page. Say where it breaks a ruling, where a promise cannot fail as written, and what a user of each library would find foreign.
