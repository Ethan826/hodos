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
`ad1977049260c5dc4ed4b553b3070bfcdb88b0ac`, in `trial/`. It is evidence and not code to copy. [The results of all 92 refused
names](2026-12-23-w02-trial-results.md) are written out (F1), and the table below is a summary.

Of the 406 names that Hodos accepts, 405 were made exactly as asked in all four ways, and
`Path.GetFullPath` left them as they were. The other one has 300 characters, and Windows made
nothing. That is over the limit of one name and over the limit of the whole path, so the trial does
not say which one stopped it (F6). The 92 names that Hodos refuses:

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
| Half of a surrogate pair | made, and the listing returned U+FFFD | the same | the same | the same |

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

1. (Coordinator) `bun run check:windows` runs `node --test tools/gates/real-windows.fixtures.ts`.
   `package.json` gains that script and nothing else. Every new TypeScript file is directly in
   `tools/gates` and ends in `.fixtures.ts` or `.test.ts`, as the scripts of the cost tests do. The
   present type check, lint and inventory then cover it, and no gate changes (F2). A `*.test.ts`
   file holds the tests that need no Windows, and `bun run check` runs it on every system. On
   another system `check:windows` fails with a message, and does not pass.
2. (Coordinator) `check.yml` gets a second job for the two Windows runners, with the same
   permissions, pins and steps, that runs `check:windows` in place of `check`. No step has a condition.
3. (Coordinator) Files are made through .NET, by one PowerShell process, and through Node. Requests
   and answers are JSON files with an identifier for each case and names as lists of UTF-16 numbers.
   The answer repeats the numbers that it received, and they are compared with the request (F9).
4. (Coordinator) Each case is one name, one program (.NET or Node) and one kind (file or
   directory), and has its own directory, which is empty before the call. The test compares what
   the call said, the whole listing by UTF-16 units, and the kind of each entry. For a name made as
   asked it also compares the content of the file, which holds the case's identifier (F7).
5. (Coordinator) A refusal is expected by its own name, such as `IOException` or `ENOENT`. Any other
   error, a missing answer or a PowerShell process that fails is a fault of the test and fails it (F7).
6. (Coordinator) Whether a name should be accepted comes from the answer that A01's table declares
   for Windows, and not from a call of `win32.segment`. The test also checks that `win32.segment`
   agrees. The cases that were asked for and the answers that came back must be the same set, with
   none missing, repeated or added, and the number of generated names is fixed (F8).
7. (Coordinator) The expected result of each refused name is written by hand in a table, from the
   results of the trial. A refused name of A01 without a row fails a test that runs on every system.
8. (Coordinator) An accepted name that is not made exactly as asked in all four ways fails the job. A
   refused name that Windows makes as asked is a fact for the document.
9. (Coordinator) Each case lies five directories below the temporary directory of the run, so that no
   name of the table can climb out of it. The test writes and removes nothing outside it (F4).
10. (Coordinator) `:$i30:$bitmap` is not run. On Windows without the correction of 2021 it could
   mark a disk as damaged, and somebody may run this test on their own computer. The trial ran it on
   GitHub's machines, which refused it. It is the only name left out, by name and with this reason,
   in the code and in the document. A test on every system shows that nothing else is left out (F4).
11. (Coordinator) Generated names are at most 100 UTF-16 units, have a fixed seed, and are printed on
   a failure. The name of 300 characters is expected to be refused by Windows. No other fixed name
   may be left out for its length: a path over 259 units fails the test before any file is made (F8).
12. (Coordinator) Rendered text: the test makes two directories with different contents, without
   Hodos, and reads each through the text of `win32.render`, by .NET and by Node, from the drive
   and from `\\localhost\C$`. The run's directory is on `C:`, in the long form of its path (F9).
13. (Coordinator) `C:docs` and `\docs` are only given to `Path.GetFullPath`, and no file is made. The
   first is asked from two directories on one drive, and the second with the current directory on `C:`
   and then on `D:`. Both runners have both drives (F5).
14. (Coordinator) The document and the README say what the calls returned, with the versions of
   Windows, Node and PowerShell. They do not say what the disk holds, or that other versions do the
   same. They say that Windows writes out an existing short name such as `RUNNER~1`, and that
   Hodos accepts one and keeps its spelling (F6).
15. (Owner, 2026-12-23) Hodos keeps refusing the device names, although both versions tested create
   `NUL.txt`, `CON` and `COM1` as ordinary files by a full path. Microsoft still says not to use them, and
   that `NUL.txt` is equivalent to `NUL`
   (<https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file>, opened that day). The document
   says both, and that `NUL` alone is still the device through .NET.

## Promises to test

"Runner" means that the coordinator shows it on the Windows runners. Such a run costs no paid
launch. Each change is a job of its own in a temporary workflow, so that each failure has one
cause, beside one job without a change that passes (F3).

| Promise | A change that must make a test fail | Where |
| --- | --- | --- |
| An accepted name is made and listed as it is, in all four ways | `a.` is added to the accepted names: both .NET cases fail | Runner |
| The names cross to PowerShell unchanged | The script keeps the low byte of each number: a name with U+0301 fails | Runner |
| A call that makes nothing is seen | Node's call is left out for one name | Runner |
| The kind of an entry is seen | A directory is made where a file was asked for | Runner |
| A refused name behaves as the table says | The row of `a.txt:b` says "as asked" | Runner |
| Every refused name has a row | One row is removed | Every system |
| No case is lost | An accepted name, a generated name or one answer is dropped | Every system |
| Only one name is left out | A second name is added to the list of ruling 10 | Every system |
| Rendered text opens what it names | The other directory is rendered, once for the drive and once for the share | Runner |
| `Path.GetFullPath` leaves rendered text as it is | A final dot is added to the text just before .NET gets it | Runner |
| `C:docs` depends on the current directory | The directory is not changed between the readings | Runner |
| `\docs` depends on the current drive | The drive is not changed between the readings | Runner |
| A failed PowerShell process is not taken for a refusal | The script ends with exit code 1 | Runner |
| The job fails when a test does | Any change above marked "Runner" | Runner |

## Input domain

- Windows Server 2025 and Windows 11 on ARM, NTFS, on GitHub's runners.
- The accepted and refused names of the attack table, 300 generated names, and these edge cases of
  issue 3 and of the trial: `.temp`, a leading space, `COM0`, `COM10`, `NULL`, U+007F to U+009F each
  between two letters, an emoji, `é` composed and decomposed, U+0001 to U+001F each between two
  letters, `a.`, `a ` and a name of 200 characters.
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
- `docs/windows-names.md` has the results and the versions. Each refusal that these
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

## Task review

Codex reviewed this task on 8f10ec2 (my0co2mv-jsijno) with nine findings, F6 minor and the others
major. All are settled above, where each is named.
