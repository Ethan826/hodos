# W02: the Windows rules are compared with real Windows

Status: draft of 2026-12-23 for issues 3, 4, 5 and 6 of
<https://github.com/Ethan826/hodos>. Approved by the owner on 2026-12-23: at most six paid
launches after the task review, and at most two corrections. `src` does not change. If a
result shows a wrong rule, the coordinator takes it to the owner.

Read `AGENTS.md`, `docs/code-style.md` and `docs/architecture.md` first. Load the skills
`readable-functional-code` (with its `typescript.md`), `test-first` and `exact-and-total`
from `.claude/skills`.

## Problem

The rules for Windows names come from Microsoft's pages. The check runs on Windows and tests
the text only. No automatic test creates a file with an accepted name, or opens the text that
`win32.render` writes.

## Evidence

The coordinator ran a trial on 2026-12-23 on `windows-2025` (10.0.26100) and
`windows-11-arm` (10.0.26200), GitHub run 51379301809. It made 498 names, each in a new
directory by its full path, as a file and as a directory, through .NET and through Node. The
two machines gave the same result for every name. The trial's code is the commit
`ad1977049260c5dc4ed4b553b3070bfcdb88b0ac`, in `trial/`. It is evidence and not code to copy.

Of the 406 names that Hodos accepts, 405 were made exactly as asked in all four ways, and
`Path.GetFullPath` left them as they were. The other one has 300 characters, and Windows made
nothing. The 92 names that Hodos refuses:

| Names | .NET, file | Node, file | .NET, directory | Node, directory |
| --- | --- | --- | --- | --- |
| `< > " \| ? *`, U+0001 to U+001F, and a colon at the start or at the end of a drive (`C:`) | refused | refused | refused | refused |
| U+0000 | refused | refused | refused | refused |
| `a.`, `a `, `static..` | made as `a`, `static` | as asked | made as `a`, `static` | as asked |
| `...`, `.. `, `. .` | refused | as asked | the parent, already there | as asked |
| `a:b`, `C:x`, `a.php::$DATA` | made as `a`, `C`, `a.php` | the same | refused | refused |
| `.git::$INDEX_ALLOCATION` | refused | refused, and makes the directory `.git` | makes `.git` | makes `.git` |
| `NUL` | reports success, and makes nothing | as asked | refused | as asked |
| `NUL.txt`, `NUL .txt`, `CON`, `PRN`, `aux.h`, `COM1`, `COM¹`, `lpt9.log`, `CONIN$`, `CONOUT$` | as asked | as asked | as asked | as asked |
| Half of a surrogate pair | made, listed with U+FFFD | the same | the same | the same |

- A file made below a directory that `win32.render` names was read back through `C:`, `D:`,
  `\\localhost\C$` and `\\localhost\D$`, by .NET and by Node. `GetFullPath` left all four as
  they were.
- `C:docs` and `\docs` named different files when the current directory changed.
- In a first run (51378919084) the temporary folder's own path held the short name `RUNNER~1`.
  `GetFullPath` wrote it out as `runneradmin`. A path with a short name is legal, and is not in
  the form that Windows prefers.
- Not tested: device names without a folder before them, cmd, Explorer, and older versions.

## Task

Add a test of real Windows that creates, lists and opens files through .NET and through Node.
Run it in a job of its own on the two Windows runners. Write the results in `docs`, and name
the versions in the README.

## Rulings

1. (Coordinator) The tests are in `tools/windows`, and `bun run check:windows` runs them.
   `bun run check` does not, so that every system still runs the same tests with none
   skipped. On another system the command fails with a message, and does not pass.
2. (Coordinator) The workflow gets a second job for the two Windows runners, with the same
   permissions, pins and steps. No step has a condition.
3. (Coordinator) Files are made through .NET, by PowerShell, and through Node. The names go
   to PowerShell in a JSON file as lists of UTF-16 numbers, so that no encoding and no command
   line can change them. One PowerShell process makes them all.
4. (Coordinator) Each name gets a new directory, because names that differ only by letter
   case are one file on Windows. The listing is compared exactly, by UTF-16 units.
5. (Coordinator) An accepted name that does not survive through either program fails the job.
   A refused name that Windows creates as asked does not. It is a fact for the document.
6. (Coordinator) The expected result of each refused name is written by hand in a table, from
   the evidence above, and compared. A new version of Windows that behaves otherwise then fails
   the job and is seen. The names come from A01's table and are not copied.
7. (Coordinator) Generated names stay within 255 UTF-16 units, and paths within 259, the limit
   without the long path setting. The name of 300 characters in the table is accepted by Hodos and
   expected to fail on Windows, with that reason. Hodos has no limit, and the README says so.
8. (Coordinator) The generated names use a fixed seed, and a failure prints it.
9. (Coordinator) The test removes only the directory that it made in the temporary folder.
   The share test reads and writes in that directory through `\\localhost\C$`.
10. (Owner, 2026-12-23) Hodos keeps refusing the device names, although both versions tested create
   `NUL.txt`, `CON` and `COM1` as ordinary files by a full path. Microsoft still says not to use them, and
   that `NUL.txt` is equivalent to `NUL`
   (<https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file>, opened that day). The document
   says both, and that `NUL` alone is still the device through .NET.
11. (Coordinator) The test starts from the long form of the temporary folder's path. The document
   says that Windows writes out a short name such as `RUNNER~1`, and that Hodos accepts one.
12. (Coordinator) `package.json` gains the script `check:windows` and nothing else.
13. (Coordinator) The implementer has no Windows machine. What needs none, which is the choice of
   names, the table of expected results and the comparison of a listing with it, is in functions of
   its own with tests that `bun run check` runs on every system. `bun run check` also type-checks and
   lints everything in `tools/windows`. The coordinator runs the rest on the two Windows runners.

## Promises to test

| Promise | A change that must make a test fail |
| --- | --- |
| An accepted name is created and listed as it is, as a file and as a directory | `a.` is added to the accepted names once: the .NET test fails |
| The names cross to PowerShell unchanged | The script keeps only the low byte of each number: an accented name fails |
| A refused name behaves as the table says | The row of `a:b` says "as asked", or a refused name of A01's table has no row |
| Rendered text opens the directory it names, on a drive and on a share | The path of another directory is rendered |
| `Path.GetFullPath` leaves rendered absolute text as it is | The text with `a.` is given to it once |
| `C:docs` and `\docs` depend on the current directory or drive | The current directory is not changed between the two readings |
| The job fails when a test does | The first row above, on a probe branch |

## Input domain

- Windows Server 2025 and Windows 11 on ARM, NTFS, on GitHub's runners.
- The accepted and refused names of the attack table, the edge cases that issue 3 lists, and
  generated names.
- Not covered: other file systems, Explorer, cmd, older versions, other servers, and what
  a program does with a device name that has no folder before it.

## Done when

The implementer's work is complete when the checks that they can run have passed and the
handoff is written. What is left to the coordinator (the runs on the runners, the mutants,
deleting a file) goes under the heading "For the coordinator". The final message has the words
"Work incomplete" only if the implementer stopped before their own work was done. Two
launches were lost to that marker, in W01 and in A01.

- `bun run check` passes on macOS and on the four runners of `check.yml`, with the same number of
  tests on each and none skipped. There are 855 before this session.
- `bun run check:windows` passes on both Windows runners. The coordinator runs each round through the
  temporary branch `probe/windows-names` before each review.
- Each promise above has been seen to fail with its change, the first on a runner.
- `docs/windows-names.md` has the table of results and names both versions. Each refusal that these
  versions do not need has its reason beside it.
- The README names the versions, what was tested, and what was not.

## Rules

- Do not change `src`, the rows or answers of A01's table, `tools/vendor`, `.claude/skills`,
  `AGENTS.md`, `architecture.layers.json`, `vision.md`, `docs/research.md`, `docs/plans` or
  `bun.lock`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries.
- Install nothing, make no commit and use no network.

## For the reviewer

You can read and not run. Look for a Windows test that could pass without making a file, for a
name that is skipped in silence, for an expected result that was taken from the run and not from
the evidence, and for a claim in the document or the README that goes beyond the two versions.
