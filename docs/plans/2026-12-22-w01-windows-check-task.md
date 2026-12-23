# W01: the full check passes on Windows, on GitHub Actions

Status: approved by the owner on 2026-12-22, before its task review. Issue 2 of the repository, the
first of epic 1.

Read `AGENTS.md`, `docs/code-style.md` and "Verification before library
implementation" in `docs/architecture.md` first. Load the skills
`readable-functional-code` (with its `typescript.md`), `test-first` and
`exact-and-total` from `.claude/skills`.

## Problem

Nobody had run this repository on Windows. The coordinator did on 2026-12-22, on
commit fd002c8, with GitHub's `windows-2025` and `windows-11-arm` runners, Node
26.6.0 and Bun 1.5.0. Both gave the same results.

Run 1, 51232717291, as the repository stands: install, the baseline check, the
type checks, the layer gate and all 299 library tests pass. `check-vendor`,
`check-lint`, `check-gate-lint`, `check-recursion` and 100 of 383 gate tests fail.

Run 2, 51233153934, with a `.gitattributes` of the one line
`* text=auto eol=lf`: `check-gate-lint` and `check-recursion` pass too.
`check-vendor`, `check-lint` and 80 gate tests fail. The library is not at fault in
any of them.

| Cause | Where | What fails in run 2 |
| --- | --- | --- |
| A path is given to `--import`, where Node needs a `file://` URL on Windows | `tools/gates/child-result.ts:6` | 50 tests: cost, huge input and child process tests |
| A name made with `join` has `\`, and the compiler's has `/` | `tools/gates/compiler-fixture.ts:32`, `:36`, `:42`; `tools/gates/test-project.test.ts:15` | 13 tests, the README example among them |
| `relative` gives `\`, and the inventory or an expected value has `/` | `check-lint.ts:12`, `check-gate-lint.ts:12`, `gate-lint.ts:29`, the listing in `blank-lines.test.ts`, `lint-profile.test.ts` | `check-lint`, and 10 tests |
| `readlink` gives `..\.claude\skills` | `tools/gates/skills-lock.ts:96` | `check-vendor`, and 7 tests |

`skills-lock.ts:104` also uses `relative`, behind the link check that fails first.

Run 3, 51234495697, with the preload also given as a URL: 45 more tests pass on
`windows-2025` and 49 on `windows-11-arm`. What still fails is the spelling of paths, the
signal test of ruling 11 on both, and four cost tests on `windows-2025` (ruling 12).

Without `.gitattributes`, git writes CRLF on a Windows runner, and the vendored
files no longer match their digests.

## Task

Make `bun run check` pass on Windows with every test that runs on macOS, and add
the workflow that runs it there.

## Rulings (settled)

1. (Coordinator) `.gitattributes` holds `* text=auto eol=lf`. Every text file in
   the index has LF already, so no file changes. With the
   owner's OK the coordinator commits it before the session opens, since the
   implementer cannot write it (F1). A test reads the
   attributes that git applies to a file in each of `src`, `test`, `tools/gates`,
   `tools/vendor` and `docs`, so a rule for the vendored files alone fails (F6).
2. (Coordinator) Inside the tools, a path from the repository's root is written
   with `/` on every system. One small function in one module turns a system path
   into that form. It is used where a path comes from `relative`, `join`,
   `readdir`, `readlink` or ESLint, and not where paths are compared.
3. (Coordinator) That function takes the separator as an argument or has a pure
   part that does. On macOS a backslash is an ordinary character in a name, so
   replacing every backslash on every system is wrong. Its tests run on macOS for
   both separators. They hold a POSIX path of several names, one with a backslash in
   it, a Windows path with several separators, and a second application that changes
   nothing (F3, F6).
4. (Coordinator) Where TypeScript's own form of an absolute path is needed, use
   the same function: it changes separators only, and takes an absolute path or the
   target of a link as well (F3). A second function gives the path from the root. It
   uses the first, and refuses a file outside the root, which includes one on another
   drive, where `relative` gives an absolute path. It takes Node's `path.win32` or
   `path.posix`, so that macOS tests both (F3). Where Node needs a URL, use
   `pathToFileURL` or the URL that `import.meta.url` already gives.
5. (Coordinator) No test is skipped, weakened or made to depend on the system, but for
   the one in ruling 11. The
   expected values in the tests stay as they are, with `/`. The Codex link is still
   refused when it leads elsewhere, `../elsewhere/skills` included, and when a regular
   file stands in its place, as in a checkout without links (F5).
   `core-absence.test.ts:25-33` finds the layer by the system's separator, so its
   three uses change together. A planted `undefined` in a core file must still fail it,
   and it must fail if it reads no core file (F7).
6. (Coordinator) A time or memory limit does not change. If a cost test still fails on
   Windows for its limit alone after ruling 12, the coordinator reports the figures to
   the owner.
7. (Coordinator) The workflow is `.github/workflows/windows.yml`. It runs
   `bun install --frozen-lockfile` and `bun run check` on `windows-2025` and
   `windows-11-arm`, and one runner's failure does not stop the other. It has
   `permissions: contents: read`, no secrets, a time limit, and
   `persist-credentials: false`. The actions are pinned:
   - `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1` (v7.0.1)
   - `actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` (v7.2.0)
   - `oven-sh/setup-bun@0c5077e51419868618aeaa5fe8019c62421857d6` (v2.2.0)
   Node is 26.6.0 and Bun 1.5.0, as in the runs above.
   Install and check are steps of their own, with nothing that hides a failure: no
   `continue-on-error`, no `|| true`, and no pipe after the check (F9).
8. (Owner, 2026-12-22) The workflow runs on every pull request, on every push to
   `main`, and by hand.
9. (Coordinator) This task does not test what Windows does with names. Issues 3 to
   6 do. It does not change `src`.
10. (Coordinator) The gate code outside `*.test.ts` and `*.fixtures.ts` has known
    lint breaches (T01c2). Do not add to them, and do not correct them here.
11. (Owner, 2026-12-22) In run 3, a child that sent itself SIGTERM ended on Windows with
    exit code 1 and no signal. `child-result.test.ts:22-26` runs on every system and
    expects a signal on macOS and Linux, and "child exception or exit 1" on Windows. The
    part of `child-result.ts` that turns an ended process into an answer is a function of
    its own, and a test gives it a recorded result with the signal SIGTERM on every
    system (F8).
12. (Owner, 2026-12-22) Windows counts processor time in steps of about 16 ms, and four
    cost tests failed on `windows-2025` in run 3 because one run of the work is shorter
    than that. The fixtures of the POSIX, Windows and URL cost tests repeat the work, the
    same number of times for all three sizes, until the smallest size takes many steps,
    and report the time of all the repetitions. The limits, the sizes and the check of
    memory stay as they are. Repetition must not hide a slowdown: M37 and M38 of
    `docs/p05-audit.md`, and the like in the other audits, must still fail. The tests
    that read a huge text once are not repeated.

## Input domain

- Windows Server 2025 and Windows 11 ARM on GitHub's runners, and macOS. Checkouts
  with symbolic links on, as those runners have.
- A Windows checkout without symbolic links must fail in `check-vendor`, with a
  message that names the link. It is not supported.
- Paths on one drive. The runners keep the checkout on `D:` and the temporary
  folder on `C:`, and `relative` between two drives gives an absolute path. The
  tools must not take such a path for one inside the repository.

## Promises to test

| Promise | A change that must make a test fail |
| --- | --- |
| A Windows path from the root becomes the `/` form | The function returns its input |
| A POSIX name keeps its backslash | It replaces every backslash on every system |
| A path on another drive is not taken for one in the repository | It is returned as a relative path |
| The Codex link is accepted in either spelling, and refused when it leads elsewhere | The comparison is dropped, or only the last name is compared |
| Child processes start from a `file://` URL | A path is given again: seen on Windows only |
| A cost test measures many clock steps | The work runs once: the smallest size reads 0 or one step on Windows |
| A slowdown is still caught | M37 or M38 passes |
| Text files are checked out with LF | `.gitattributes` is removed: seen on Windows only |

The two marked "Windows only" are shown by the coordinator in a Windows run. On
macOS, a test reads the child's own `process.execArgv`, which holds a URL (F6).

## Rules

- Do not change `src`, `tools/vendor`, `.claude/skills`, `AGENTS.md`,
  `architecture.layers.json`, `vision.md`, `docs/research.md`, `docs/plans`,
  `bun.lock` or `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new
  allowlist entries.
- Install nothing, make no commit and use no network.
- In `docs/architecture.md`, say where the check runs and how the tools write paths.

## Done when

- `bun run check` passes on macOS. It runs 682 tests before this session.
- The coordinator has run the tree on both Windows runners, before each review. The
  workflow of ruling 7 does not run on `probe/windows`, so the coordinator pushes
  there a commit of the round's tree with one more file, a copy of that workflow that
  runs on a push to that branch. It never lands (F2). The check passes
  there with the same number of tests as on macOS. The implementer has no Windows
  computer. A failure there is a finding for the next correction.
- The handoff lists each file changed and why, each command with its exit code,
  each place in `tools` that makes or compares a path and what was decided there,
  for each new test how it was seen to fail and with what message (F4), the
  proposed mutants, and any question. The coordinator runs the mutants.
- The handoff also says why these need no change, or what changed:
  `test-project.test.ts:44-51`, `gate-process.test.ts:45-48`,
  `tree-shaking.test.ts:11` and `:241-243`, and `inventory.ts:27-28`.

## For the reviewer

You can read and not run. The coordinator's rulings hold the results of the
Windows runs. Look for a place that makes or compares a path and was missed, for a
test that became weaker, and for a workflow that could pass without running the
check.

F-numbers are findings of task review mxzjs1ly-w0rfxv. All nine were accepted.
