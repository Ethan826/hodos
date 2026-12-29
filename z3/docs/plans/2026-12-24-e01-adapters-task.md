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

1. Many exports in the three folders have no comment, or one that leaves out what the function accepts and how it fails. Each comment must be fit to publish, stand on its
   own, and keep the facts of the function that it wraps, as `docs/code-style.md` asks. This includes the members of each `NativePaths`.
2. `native` of the fp-ts entry also exports the two providers. They belong at the top of the entry only.
3. The tests are a beginning. The table below says what is missing.
4. `layer-gate.test.ts` has no rows for fp-ts and neverthrow, and the lint fixtures have none for the exception in ruling 7.

The coordinator tries the lowest version that each peer range allows, `effect` 4.2.1, `fp-ts` 2.16.0 and `neverthrow` 8.0.0.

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
9. (Coordinator) `layerPosix` and `layerWin32` stay static members of `Paths`, as the owner has seen them. A bundle of `Paths` may contain both readers.
10. (Coordinator) A schema accepts a value that the library made, and a copy made with a spread, which shares the same frozen contents. A value forged with the private
    key, through reflection, stays outside the promise, as it does in the rest of the library.
11. (Coordinator) Every exported type and value is in the lists of the design. Nothing else is exported.

## Promises to test

| Promise | How the test shows it | Changes that must each make it fail |
| --- | --- | --- |
| Every function of every adapter gives the answer of the main entry | Fixed texts, chosen so that the strict and lenient readers differ and the targets differ, for every function that reads text, on every target and both systems. Compare the raw failure first, nested `reason` included, with `_tag` or `code` as the design says, and only then its fields. Random texts as well | `parse` is the lenient reader. A function of one target is that of another. A nested `_tag` becomes `code`. A field is left out |
| Each entry exports exactly the design's names and types | The spike's test for values, and a compiler fixture for types and signatures | A name is added. A name is missing. A failure type is widened. One is narrowed |
| No function throws for any text | Each function that reads text, with a text that it refuses, and random texts | `segment` is the main entry's throwing form |
| The Effect layers supply their own system | One program run with each, with different exact texts | The layers are exchanged |
| An Effect program without a layer does not compile, and neither does an fp-ts program without a provider | Compiler fixtures at the call that runs the program | The service gets a default |
| An fp-ts service spreads beside others, and dependencies combine | A program that needs `PathsService` and a service of its own, whose keys include a string named like the private symbol. No string key of the provider is visible. The combined type names both services | The key is a string |
| `MonoidDirectory` and `ReducerAppend` have an identity, are associative, and keep the order of `append` | Against the main entry's `append`, with `combine` and `combineAll` apart | The two sides are exchanged. `combineAll` reverses its list |
| `EqPath` agrees with `equals` | Paths that differ in root, end and names, one at a time | It compares the end only |
| A schema decodes what it encodes, and refuses other anchors, ends, spellings and names, with the fields of the failure in its message | One case for each | It reads with `parseLenient`. It ignores the anchor. The message is empty |
| The main entry mentions none of the libraries | Its bundle, and every declaration file that its declarations reach in the packed library | It exports a value of an adapter. It exports only a type of one |
| An adapter needs its own library and no other | Install the packed library, add one library at a time, and load each entry | One adapter uses another's library in code that runs |
| No library is a dependency | The packed manifest | A peer becomes a dependency. A peer is not optional |
| All entries share one core | Paths of each packed entry used with each other entry | An adapter is bundled by itself |
| The packed declarations of each adapter compile | A small program for each, with both kinds of module resolution, and with the types of Node | `fp-ts/Either` is imported in place of `fp-ts/lib/Either.js`. For this one the load in Node fails |
| Each service bundles its own reader only, `Paths` excepted | The spike's test | A mark `@__PURE__` is missing |
| The gates hold the boundary | Rows for an adapter with its own library, with another's, with another adapter, and the main entry with an adapter, for values and for types. The lint refuses a call of a call in fp-ts and neverthrow, and allows it in Effect | The adapter's rule is left out of the gate |

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`, `README.md`, `docs`, `bun.lock`, or the development
  dependencies in `package.json`. They already have fp-ts and neverthrow.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries. The change to the lint in the spike is the only one allowed.
- No test loses a case. Install nothing in the project, make no commit and use no network. The package test installs its own tarball offline.
- You may run, as often as you like: `bun run check`, `node --test <files>`, `node_modules/.bin/tsc --noEmit -p <project>`,
  `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` and `git apply` of the spike. You may copy the repository to a temporary
  folder and change it there.
- Await every `fc.assert`. Compare long lists to a boolean.

## Done when

Your work is complete when the list under "Start from the spike" is done, every promise has a test, `bun run check` passes with more than 1,624 tests and none
skipped, and the handoff is written. The spike is the starting point, so no test has to be seen failing before the code exists. For each promise, make one of its
changes in a copy of the repository under the system's temporary folder, and see the test fail. The coordinator makes the others.

The handoff lists what you changed from the spike and why, and each command with its exit code. Work left to the coordinator (the runs on GitHub, the lowest
peer versions, the pages) goes under the heading "For the coordinator", and is no reason to write "Work incomplete".

Your final message is the handoff. Write no handoff file.

## Task review

Codex reviewed this task and the first spike on 2026-12-24 (my23frux-zi9869) and made 12 findings. The coordinator fixed F5, F7 and part of F12 in the spike: the lenient
readers of neverthrow, the bundles, one Eq for each target, and the text last in every fp-ts reader. F4 is the list of names in the design. F6 is ruling 10. F8, F9 and F10 are in the
table. F1 and F2 are in the rules. For F3, the coordinator pushes each round with a workflow that starts on `probe/e01`. For F11, the coordinator changes the pages.
