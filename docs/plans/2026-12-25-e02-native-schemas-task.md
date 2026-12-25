# E02: schemas for native paths, and a name that overflows on Node 24

Status: a draft. The owner has not approved any launch.

Proposed terms: one Codex review of this task, then at most four paid launches, of which one may be a correction. Each round is tested on
GitHub through a temporary branch, `probe/e02`. The owner approves each of these separately: the launches, closing the session, the landing,
and each push.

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

Run `git apply docs/plans/2026-12-25-e02-native-schemas-spike.patch`. It has working code and tests for the whole task, and the whole check passes with
it on Node 26.6.0 and 24.0.0. Keep what is right, and finish it. You may change anything in it. Known to be unfinished:

1. The comments in `native-schemas.ts` and `schema.ts` need the care of `docs/code-style.md`.
2. The tests use fixed texts. Add a round trip with random names for both systems, as `effect-adapter.test.ts` has for the other targets.

## Rulings

1. (Coordinator, for the owner to approve with this task) The schemas are `native.PathFromString` and `native.SegmentFromString`, exported by
   `hodos-path/effect` in a namespace `native`, the name that the fp-ts entry uses. The Effect entry gets no other new name.
2. (Coordinator) `PathFromString` needs `Paths` to decode and to encode. It is not a member of `NativePaths`, because every program that uses
   `Paths` would then bundle Effect's Schema.
3. (Owner, 2026-12-22) A schema reads with `parse`, and never with `parseLenient`. Its message shows the fields of the failure.
4. (Coordinator) `SegmentFromString` needs no service, because the rules for names are the same on both systems.
5. (Coordinator) The pattern loses its `u` flag and nothing else. The coordinator compared both forms on 8.9 million texts, eight for each Unicode
   code point, and found no difference. No limit on the length of a name is added.
6. (Owner, 2026-12-25, following the coordinator's advice) `NativePaths` in the main entry gets no `render` that throws.

## Promises to test

The coordinator made each change marked with a star on the spike, and a test failed each time.

| Promise | How the test shows it | Changes that must each make it fail |
| --- | --- | --- |
| One schema reads and writes the text of the system that `Paths` supplies | Decode and encode one struct with each layer, with different exact texts | It always uses `posixPaths` * |
| It reads strictly | The lenient spelling of each system is refused | It reads with `parseLenient` * |
| It writes what the service writes, and fails for a root of the other system | A Windows folder encoded with the POSIX layer gives `InvalidRoot` | Encoding ignores the path * |
| The message shows the fields of the failure | The text of the message | The failure is dropped * |
| Names follow the Windows rules on both systems | `NUL` is refused with either layer | It uses the POSIX rules * |
| The types are exact, and a program without a layer does not compile | Compiler fixtures in `adapter-types.test.ts` | The service has a default |
| Each entry exports exactly the approved names | The lists in `adapter-exports.test.ts` and `adapter-types.test.ts` | A name is added |
| A program that uses only `Paths` does not bundle Schema | A row in `effect-bundle.test.ts`, which the spike lacks | The schemas become members of the service |
| No Windows name makes a reader throw | The existing cost test, on Node 24 | The `u` flag returns |

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`, `README.md`, `docs`, `.github`, `bun.lock` or
  `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries, and no change to the lint or to the limits of a test.
- No test loses a case. Install nothing, make no commit and use no network. The package test installs its own tarball offline.
- You may run, as often as you like: `bun run check`, `node --test <files>`, `node_modules/.bin/tsc --noEmit -p <project>`,
  `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` and `git apply` of the spike.
- Await every `fc.assert`. Compare long lists to a boolean.

## Done when

Your work is complete when the two items under "Start from the spike" are done, every promise has a test, `bun run check` passes with more than 1,772 tests
and none skipped, and the handoff is written. The spike is the starting point, so no test has to be seen failing before the code exists. Do not make
the changes in the table: the coordinator makes them.

The handoff is your final message. It lists what you changed from the spike and why, and each command with its exit code. Work left to the coordinator goes
under the heading "For the coordinator", and is no reason to write "Work incomplete".

## For the coordinator

- Run the whole check on Node 24.0.0 before landing. That version prints a warning about TypeScript that some gate tests do not expect, so set
  `NODE_OPTIONS=--disable-warning=ExperimentalWarning`.
- Land a GitHub job on Node 24.0.0 with this task and not before it, because the job fails without the fix.
- Update `docs/architecture.md`, `docs/research.md`, the README and the configuration example, which uses URL paths today.
