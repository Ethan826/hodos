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
Other causes may stand behind these: none of the 50 child process tests has yet
run its body on Windows.

Without `.gitattributes`, git writes CRLF on a Windows runner, and the vendored
files no longer match their digests.

## Task

Make `bun run check` pass on Windows with every test that runs on macOS, and add
the workflow that runs it there.

## Rulings (settled)

1. (Coordinator) `.gitattributes` holds `* text=auto eol=lf`. Every text file in
   the index has LF already, so no file changes.
2. (Coordinator) Inside the tools, a path from the repository's root is written
   with `/` on every system. One small function in one module turns a system path
   into that form. It is used where a path comes from `relative`, `join`,
   `readdir`, `readlink` or ESLint, and not where paths are compared.
3. (Coordinator) That function takes the separator as an argument or has a pure
   part that does. On macOS a backslash is an ordinary character in a name, so
   replacing every backslash on every system is wrong. Its tests run on macOS for
   both separators, and hold a POSIX name with a backslash in it.
4. (Coordinator) Where TypeScript's own form of an absolute path is needed, use
   the same function. Where Node needs a URL, use `pathToFileURL` or the URL that
   `import.meta.url` already gives.
5. (Coordinator) No test is skipped, weakened or made to depend on the system. The
   expected values in the tests stay as they are, with `/`. The Codex link is still
   refused when it leads elsewhere.
6. (Coordinator) A time or memory limit does not change. If a cost test fails on
   Windows for its limit alone, the coordinator reports the figures to the owner.
7. (Coordinator) The workflow is `.github/workflows/windows.yml`. It runs
   `bun install --frozen-lockfile` and `bun run check` on `windows-2025` and
   `windows-11-arm`, and one runner's failure does not stop the other. It has
   `permissions: contents: read`, no secrets, a time limit, and
   `persist-credentials: false`. The actions are pinned:
   - `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1` (v7.0.1)
   - `actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` (v7.2.0)
   - `oven-sh/setup-bun@0c5077e51419868618aeaa5fe8019c62421857d6` (v2.2.0)
   Node is 26.6.0 and Bun 1.5.0, as in the runs above.
8. (Owner, 2026-12-22) The workflow runs on every pull request, on every push to
   `main`, and by hand.
9. (Coordinator) This task does not test what Windows does with names. Issues 3 to
   6 do. It does not change `src`.
10. (Coordinator) The gate code outside `*.test.ts` and `*.fixtures.ts` has known
    lint breaches (T01c2). Do not add to them, and do not correct them here.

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
| Text files are checked out with LF | `.gitattributes` is removed: seen on Windows only |

The last two cannot fail on macOS. The coordinator shows them in a Windows run.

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
- The coordinator has run the tree on both Windows runners, and the check passes
  there with the same number of tests as on macOS. The implementer has no Windows
  computer. A failure there is a finding for the next correction.
- The handoff lists each file changed and why, each command with its exit code,
  each place in `tools` that makes or compares a path and what was decided there,
  the proposed mutants, and any question.

## For the reviewer

You can read and not run. The coordinator's rulings hold the results of the
Windows runs. Look for a place that makes or compares a path and was missed, for a
test that became weaker, and for a workflow that could pass without running the
check.
