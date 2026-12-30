# E02: schemas for native paths, and a name that overflows on Node 24

Approved by the owner on 2026-12-25. Terms: one Codex review of this task, then at most four paid launches, of which one may be a correction. Each round is tested on
GitHub through a temporary branch, `probe/e02`. The owner approves each of these separately: closing the session, the landing, and a push of
`main`.

`AGENTS.md` names skills that are not in this worktree. Load `readable-functional-code` (with its `typescript.md`), `test-first`,
`exact-and-total` and `decision-core-architecture`, and leave the rest to the coordinator. Read `AGENTS.md`, `docs/code-style.md` and
`docs/architecture.md` first.

## Two problems

**A program cannot decode a native path.** The Effect entry has `PathFromString` for `posix`, `win32` and `url`. A program that runs on
several systems keeps its data folder in its settings as a native path, and there is no schema for one. The design of E01 left it
out "because reading one depends on the system". A schema of Effect 4 can require a service, so this one can require `Paths`.

**`win32.safeSegment` can throw on Node 24.** Its result type promises that it does not. In `src/domain/win32-names.ts` the pattern
`/(?<![ .])[ .]+$/u` throws `RangeError: Maximum call stack size exceeded` when a name has a character above U+00FF and a run of
about 8.4 million dots or spaces. Seen on Node 24.0.0 and 24.13.0, with `safeSegment` of `win32` and `NativePaths`, `win32.safeShare`, and
both readers. `safeUploadSegment` checks the length first, and is not affected. Node 26.6.0 does not throw. `package.json` promises Node 24, and the
checks on GitHub run only on 26.6.0, so nothing had shown it. The test "Windows runs costs grow with UTF-16 units" fails on Node 24 because of it.

## Start from the spike

Run `git apply docs/plans/2026-12-25-e02-native-schemas-spike.patch`. It has working code and tests for the whole task. The task review found faults in
the first spike, and the coordinator fixed them. The whole check passes with it on Node 26.6.0 and 24.0.0, with 1,783 tests.

Read every line of it as a reviewer would, against `docs/code-style.md`, `readable-functional-code` and the table below. Correct what falls short, the
comments included. You may change anything in it. If you find nothing to change, say so in the handoff. That is a complete result.

## Rulings

1. (Owner, 2026-12-25) The schemas are `native.PathFromString` and `native.SegmentFromString`, exported by
   `hodos-path/effect` in a namespace `native`, the name that the fp-ts entry uses. The Effect entry gets no other new name.
2. (Coordinator) `PathFromString` needs `Paths` to decode and to encode. The public type says so by itself, with its three parameters, because a type
   that hides the need lets a program compile and then fail. It is not a member of `NativePaths`, because every program that uses
   `Paths` would then bundle Effect's Schema.
3. (Owner, 2026-12-22) A schema reads with `parse`, and never with `parseLenient`. Its message shows the fields of the failure.
4. (Coordinator) `SegmentFromString` needs no service, because the rules for names are the same on both systems.
5. (Coordinator) The pattern loses its `u` flag and nothing else. The coordinator compared both forms on 8.9 million texts, eight for each Unicode
   code point, and found no difference. No limit on the length of a name is added.
6. (Owner, 2026-12-25, following the coordinator's advice) `NativePaths` in the main entry gets no `render` that throws.

## Promises to test

The coordinator made each change in the last column on the spike, one at a time, and a test failed each time. Do not make them again.

| Promise | How the test shows it | Change that makes it fail |
| --- | --- | --- |
| A schema reads and writes with the service that the program supplies | A layer whose `parse` and `render` give answers of their own, each direction apart | Reading, or writing, always uses `posixPaths` |
| It agrees with the main entry on both systems | Random names below `/`, a drive and a share, built and written by the main entry | The same |
| It reads strictly | Each lenient spelling apart. The main entry's lenient reader accepts it, and the schema refuses it | It reads with `parseLenient` |
| It refuses a root of the other system, in both directions | The exact message for a Windows folder on POSIX, and the reverse | Writing always uses `posixPaths` |
| A failure has all its fields and none of the refused text | The exact message for `secret/../b` | The message has only the tag |
| Names follow the Windows rules on both systems, and need no service | Exact texts both ways without a layer, five refusals, and refused names inside a path on each system | It uses the POSIX rules |
| The types are exact, and no program runs without `Paths` | Compiler fixtures for an inferred and an annotated schema, decoding and encoding | The type leaves `Paths` out |
| Each entry, and the namespace, has exactly the approved names | Lists of values and of types | A type is added to the namespace |
| A program that uses only `Paths` does not bundle Schema | Its bundle, and the bundle of `native` as the control | |
| No Windows name makes a reader throw | Ten million dots and spaces beside `請`, admitted and refused, with the exact fault | The `u` flag returns, on Node 24 |

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`, `README.md`, `docs`, `.github`, `bun.lock` or
  `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries, and no change to the lint or to the limits of a test.
- No test loses a case. Install nothing, make no commit and use no network. The package test installs its own tarball offline.
- You may run, as often as you like: `bun run check`, `node --test <files>`, `node_modules/.bin/tsc --noEmit -p <project>`,
  `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` and `git apply` of the spike.
- Await every `fc.assert`. Compare long lists to a boolean.

## Done when

Your work is complete when you have read the spike and corrected what falls short, every promise has a test, `bun run check` passes with at least as many
tests as the spike has and none skipped, and the handoff is written. The spike is the starting point, so no test has to be seen failing before the code exists. Do not make
the changes in the table: the coordinator makes them.

The handoff is your final message. It lists what you changed from the spike and why, and each command with its exit code. Work left to the coordinator goes
under the heading "For the coordinator", and is no reason to write "Work incomplete".

## For the coordinator

- Run the whole check on Node 24.0.0 before landing. That version prints a warning about TypeScript that some gate tests do not expect, so set
  `NODE_OPTIONS=--disable-warning=ExperimentalWarning`.
- Land a GitHub job on Node 24.0.0 with this task and not before it, because the job fails without the fix.
- Push each round with `push-round.sh`, which adds a workflow that starts on `probe/e02`.
- Say in the E01 design and in `docs/research.md` that E02 replaces the list of names and the sentence that there is no native schema. Update
  `docs/architecture.md`, the README and the configuration example, which uses URL paths today.

## Task review

Codex reviewed this task and the first spike on 2026-12-25 (my2zb6qp-nvfywp) and made 11 findings. The coordinator reproduced F1: an annotated schema compiled
without `Paths` and failed when it ran. The type in ruling 2 fixes it. F3, F4, F5, F6, F7 and F9 are fixed in the spike and in the table. F2 is right that the
trigger needed a test of its own, which the spike now has. It is wrong that the cost test lacks the trigger: its last text ends in `\ud800`, and with the `u` flag it fails on Node 24.
F8 is under "For the coordinator". F10 and F11 ask for nothing.
