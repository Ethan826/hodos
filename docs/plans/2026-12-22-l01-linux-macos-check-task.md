# L01: the full check runs on Linux and macOS runners too

Status: draft of 2026-12-22 for [issue 7](https://github.com/Ethan826/hodos/issues/7).
It runs under the owner's approval of that night, which the plan quotes. The terms are at
most six paid launches after the task review, and at most two corrections. Two launches are
expected.

Read `AGENTS.md`, `docs/code-style.md` and "Verification before library
implementation" in `docs/architecture.md` first. If a correction touches TypeScript, load the
skills `readable-functional-code` (with its `typescript.md`), `test-first` and
`exact-and-total` from `.claude/skills`.

## Problem

`bun run check` has passed on one Mac and, from W01, on two Windows runners. No
workflow on `main` runs it on Linux or macOS. A file name in the wrong
case, for example, works on a Mac and fails on Linux.

## Evidence

On tree e0dd3d4b, by reading and by script, before any run on Linux:

- No certain failure was found.
- All 638 relative imports, 71 Markdown links and the Codex link were compared with
  git's own spelling. None differs by case.
- No package in `bun.lock` is limited to a system or a processor.
- `readdir` gives sorted names on Linux and macOS, and `maxRSS` is in KiB on both.
- Possible failures are the cost tests: the growth limits (the tightest CPU ratio on
  Windows was 0.78 of its limit) and the 12 second limit of one child (the slowest used
  5.9 s of CPU on `windows-2025`). The macOS runner has 3 processors and 7 GB.
- `docs/architecture.md:74-76` names only the Windows runners.

Spike, by the coordinator on 2026-12-22, with a temporary workflow on the branch
`probe/linux`. Every job passed at its first run, with 700 tests, none failed or skipped:

| Tree | GitHub run | Runners |
| --- | --- | --- |
| e0dd3d4b | 51242929186 | `ubuntu-24.04`, `ubuntu-24.04-arm`, `macos-15` |
| b50160f8, the last tree of W01 | 51243884736 | `ubuntu-24.04`, `ubuntu-24.04-arm`, `macos-26` |

GitHub warned that jobs on its macOS runners may wait in a queue. In the first run the
macOS job ended about five minutes after the Linux jobs.

## Task

Run the full check on Linux and macOS runners in the workflow that W01 added, and
name that workflow for all systems. The spike found nothing to correct.

## Rulings

1. (Owner, 2026-12-22) "Shouldn't CI/CD also exercise Linux/posix?" and "Then bring it in
   via Tarlatan with some prework done."
2. (Coordinator) `.github/workflows/windows.yml` is renamed to
   `.github/workflows/check.yml`, with `name: Check`. There is one workflow and one
   matrix, so that every system runs the same steps. The implementer adds `check.yml` and
   lists `windows.yml` for deletion, and the coordinator deletes it before the first
   check, because the session's brief lets no agent delete a file.
3. (Coordinator) The matrix is `ubuntu-24.04`, `ubuntu-24.04-arm`, `macos-26`,
   `windows-2025` and `windows-11-arm`. The labels name a version and never `-latest`. The
   owner was told of this choice, of the triggers in ruling 4, and of the reasons:
   `macos-26` is close to the owner's Mac, GitHub will retire `macos-15` first, and
   Linux on ARM passed in the spike and costs nothing for a public repository.
4. (Coordinator) Nothing else in the workflow changes: the triggers, `permissions`,
   `fail-fast: false`, the time limit, the pinned actions, Node 26.6.0, Bun 1.5.0, and
   separate steps for install and check. No step or runner gets
   `continue-on-error`, `|| true` or a condition.
5. (Coordinator) The step that sets `core.autocrlf` stays before the checkout, on every
   system. It changes nothing on Linux and macOS, and Windows needs it.
6. (Coordinator) A failure is corrected at its cause. No test is skipped, weakened or
   made to depend on the system, and no limit of time or memory changes. If a cost
   test fails for its limit alone, stop. The coordinator takes the figures to the owner.
7. (Coordinator) `docs/architecture.md` names the five runners where it now names
   two. What it says of a Windows checkout stays.
8. (Coordinator) No test reads the workflow file. The repository has no YAML parser, and
   a match on text would not show that the check ran. The logs show it.
9. (Coordinator) This task does not ask whether Linux can create and read back every
   name Hodos accepts. It does not change `src`.

## Input domain

- The five runners of ruling 3, with Node 26.6.0 and Bun 1.5.0, and the owner's Mac.
- A checkout with symbolic links and LF line endings.
- Not covered: musl, containers, Intel Macs and other Node versions.

## Promises to test

| Promise | A change that must make the check fail | Shown by |
| --- | --- | --- |
| The check runs on Linux | `ubuntu-24.04` is taken out of the matrix: its job is absent from the run | Coordinator, the list of jobs |
| The check runs on a macOS runner | `macos-26` is taken out of the matrix: its job is absent from the run | Coordinator, the list of jobs |
| A name in the wrong case is caught | `tools/gates/child-result.test.ts` imports `./Child-result.ts`: the Linux job fails | Coordinator, on a probe branch |
| A failing check fails the job | The same probe: the Linux job is red, and not only its log | Coordinator, the same run |
| One system's failure does not hide another's | The same probe: the other jobs still finish | Coordinator, the same run |
| Every system runs every test | One test is skipped on Linux: the counts differ, or `skipped` is not 0 | Coordinator, the five logs |
| Windows still gets LF | The `core.autocrlf` step is removed: `check-vendor` fails on Windows, as in W01 | W01's record |

If the spike needs a code correction, add a row for it, with a test that fails on macOS
too where that is possible.

## Rules

- Do not change `src`, `tools/vendor`, `.claude/skills`, `AGENTS.md`,
  `architecture.layers.json`, `vision.md`, `docs/research.md`, `docs/plans`,
  `bun.lock` or `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new
  allowlist entries.
- Install nothing, make no commit and use no network.

## Done when

- `bun run check` passes on macOS. It runs 700 tests before this session.
- The coordinator has run the round's tree on all five runners before each review.
  Install and check pass, with the same number of tests on each and on the Mac, none
  skipped. The workflow does not run on a probe branch, so the pushed commit
  has one more file, a copy of it that does. That file never lands. The
  owner approved the branch `probe/linux` for this.
- The handoff lists each file changed and why, each command with its exit code, and any
  question. It says that the implementer could not run Linux.

## For the reviewer

You can read and not run. Look for a workflow that could pass without running the
check on a system, for a label that does not exist, for a changed pin or permission,
and for text that still says the check runs only on Windows runners.
