# Z1b session record

Task: [Z1b](2026-12-28-z1b-zipper-task.md), with a spike as a patch. The owner approved one task review and four launches (199). All were used.

| Step | Client | Result |
| --- | --- | --- |
| Task review my86vez2-lfhq9w | Claude, $1.13 | Eleven findings, and no wrong move or edit. The index was not checked after every edit, a helper accepted a place that is not in the folder, and two helpers differed from those of Effect |
| Implement my87gncg-tp747s, launch 1 | Codex | The whole task, in 17 files. It made `entryAt` refuse an index outside the list, also for an array with odd properties, with a failing test first. It named a gap in the test of `up` after `down` |
| Review my881a5m-eg1jpv, launch 2 | Claude, $0.59 | Five findings: that gap, and four comments. Nothing wrong in the behavior |
| Correction my8836hu-j8y29m, launch 3 | Codex | All five corrected, in 4 files |
| Review my88mbvs-enq93l, launch 4 | Claude, $0.92 | Two small findings that touch no behavior. Overruled under decision 164. One is corrected in a commit after the session, and the other is on the list of follow-ups |

## Results

- The final tree 9df3426d passed all eight jobs on GitHub (run 52451736847), the speed tests included. The commit c962fa4 has the same tree.
- Both reviews read all 17 changed files. The coordinator checked this in their logs with `coverage-by-file.py`.
- The coordinator planted 41 defects in the final tree. The tests caught all of them.
- The code and tests prepared for Z2 pass on the final tree.

## What went wrong, and why

- The row "after every edit, the index is right" had one planted defect, so it looked covered. Two of the edits had no check of the index. A row that says "every" needs a defect for each member. This is on the list of follow-ups, and no script checks it yet.
- The test that `up` gives the very zipper from which `down` started never called `down`. Codex found this by reading. The defects had one for `up` and none for `down`.

## Account of session my874y4y-fv7xag

`tl account` compared the final tree with the session. Its check of itself passed, and it is complete.

1. implementer (op my87gncg-tp747s), 17 paths
2. correction 1 (op my8836hu-j8y29m), 4 paths
