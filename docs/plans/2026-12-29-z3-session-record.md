# Z3 session record

Task: [Z3](2026-12-29-z3-public-task.md), with a spike as a patch. The owner approved one task review and four launches (203). All four launches were used.

| Step | Client | Result |
| --- | --- | --- |
| Task review my91xpvr-bxf6l0 | Claude, $1.38 | Six findings, all answered in the task. Functions without `safe` in their names had no tests with wrong values, so a test file was added |
| Implement my92mj64-z3rc80, launch 1 | Codex | The whole task, in 17 files. It rewrote comments and simplified test helpers. It asked what `safeRouteTo` should do with a zipper over a tree of files |
| Review my93y0cy-m1c4kj, launch 2 | Claude, $0.81 | One major finding, two minor ones, and a nit |
| Correction my9437e4-py5aa2, launch 3 | Codex | All four corrected, in 7 files |
| Review my94o8er-dnvl4x, launch 4 | Claude, $0.90 | Two minor findings that touch no behavior. Overruled under decision 164, and corrected in a commit after the session |

## Results

- The final tree db9f226e passed all eight jobs on GitHub (run 52599603528), the speed tests included. The commit 4ddfcc6 has the same tree.
- GitHub run 52599593667 caught all 55 planted defects and passed the 62 tests of types that are prepared for Z4.
- Both reviews saw every new line. The coordinator checked this in their logs with `coverage-by-file.py`.

## The question from launch 1

From untyped code, `safeRouteTo` accepted a zipper over a tree of files. Below the top it gave success with a broken route, and `pattern` then threw a `TypeError`. The owner decided that such a zipper is refused with `NotAZipper` (205). The correction added the check, with tests at the top and below it.

## What went wrong, and why

- The coordinator planted the first 51 defects and ran the tests of types on the owner's Mac at the same time. The tests for three of the defects hit their time limit there. On GitHub, all 51 were caught. The coordinator's notes already said to save local compute, but the script could only run locally. Now `plant-defects.py` refuses to run on the Mac, and `push-heavy.sh` runs both checks on GitHub (206).
- After that change, the coordinator planted four new defects on the Mac with a one-off script, which the guard does not cover. The runs took a few seconds, and the coordinator told the owner.
- `coverage-by-file.py` reported nine source files as unread in the last review, although the reviewer had read them. Each line of the saved output that the reviewer read had two line numbers in front, and the script removed only one. It removes both now.

## Left for later sessions

- Z4: `CheckEntries` lets a second parameter pass when a broadly typed list follows it. The check at run time still refuses it.
- Z5: `Effect.forEach` with limited concurrency can run an item twice in effect 4.2.1. Before the entry for Effect is built, the owner has to decide which version of Effect users need at least.
