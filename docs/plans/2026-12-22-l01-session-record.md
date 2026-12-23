# L01 session record

Task: [L01](2026-12-22-l01-linux-macos-check-task.md), [issue 7](https://github.com/Ethan826/hodos/issues/7).
Landed as 690a166 on local `main`, under the owner's approval for the night of
2026-12-22, which [the plan](2026-12-21-t01-rigor-adoption-plan.md) quotes.

| Step | Client | Result |
| --- | --- | --- |
| Task review mxzmdqfx-cwl42o | Codex | Five findings, all settled in the task |
| Implement mxzmghbg-15wyke, launch 1 | Codex | `check.yml` and one passage of `docs/architecture.md`. The coordinator deleted `windows.yml`, as the task says |
| Review mxznr422-rvxrs5, launch 2 | Claude, $0.18 | No findings |

Two launches of at most six, and no correction.

GitHub run 51246133489 on tree 22553760: 700 tests passed on each of `ubuntu-24.04`,
`ubuntu-24.04-arm`, `macos-26`, `windows-2025` and `windows-11-arm`, none failed or
skipped. The session began before the tests moved to their layers in def5037. With those,
`main` has 775 tests, and it has passed the check on macOS and in a fresh export. It has
not yet run on the five runners.

In run 51246144026 one more test read `readme.md`, where the file is `README.md`. Both
Linux jobs failed by that test alone. Both Windows jobs were running at that time and
passed.

## What went otherwise than planned

- GitHub twice cancelled the macOS job of the second run after 15 minutes, with "The job
  was not acquired by Runner of type hosted even after multiple attempts". It passed when
  run for the third time. Ruling R6 of the session says that the job was run again once.
  It was run again twice.
- The macOS job of the first run started ten minutes after the others.

## Limits

- GitHub gives no promise that a macOS runner is free. A pull request can show a
  cancelled macOS job, and the remedy is to run that job again.
- Because of that delay, the second run shows for Windows only that one job's failure
  does not stop another.
- The review could read files and could not run commands.
- The check tests the tools and the library's text rules on Linux. It does not create
  files with the names that Hodos accepts.

## Account

### Account of session mxzmg7m9-6hbxit

- Session: mxzmg7m9-6hbxit, closed
- Base: 39e97ed010c62d16703fc42854a1b16e92f50aae
- Final tree: 22553760f379e2755337f9929602dca80227aa8c
- Self-check: passed
- Complete: yes
- Not covered: ignored and excluded files are never in a kept tree
- Not covered: anything outside the snapshots is not covered
- Not covered: a case-only rename on a case-insensitive file system may not reach the tree

#### Rows

1. implementer, at 1027 (op mxzmghbg-15wyke): 55ae52247e29fc174d524aa272fe671c05508ec5 to 8edfd90ad91061d460019583bc313fab5bac3e56, 2 paths
2. logged change, at 1029 (op mxzmkmx9-yehyu2): 8edfd90ad91061d460019583bc313fab5bac3e56 to 22553760f379e2755337f9929602dca80227aa8c, 1 paths

#### Justification

- row 1, implementer: task `/Users/ethan/Desktop/projects/hodos-state/mxzmg7m9-6hbxit.task.md`, digest a39b29fd0907be29f5d2895f169e86482e92f770fc10106ee4a63078d0bcd4e3
- row 1, implementer: prior work present at open: none
- row 2, logged change: note: Deleted .github/workflows/windows.yml, as ruling 2 says. No other file changed.
- row 2, logged change: names no finding

#### Paths

### `.github/workflows/check.yml`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 bce4317f10fb487fe944f65027ccdcb0321d0f4f

### `.github/workflows/windows.yml`

- row 2, logged change: deleted 100644 b13d55e0f6f489047a680066456cb509e06e63a9 to 000000 0000000000000000000000000000000000000000

### `docs/architecture.md`

- row 1, implementer: modified 100644 83163ead764df9324f8fb003ce31c803f37f1cb7 to 100644 116ffc6fcdcbdf4e35f6e47b2e79fe9a56400b99

#### Landing

- Commit: 690a1662e4a0039b862b22ebef6bcef90d37e2d2
- no path landed outside the session
