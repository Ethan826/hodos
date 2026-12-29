# Z2 session record

Task: [Z2](2026-12-28-z2-checks-task.md), with a spike as a patch. The owner approved one task review and four launches (200). All were used.

| Step | Client | Result |
| --- | --- | --- |
| Task review my8xmqks-vlonpp | Claude, $1.91 | Fifteen findings, and no wrong check. One was for the owner, who decided that a list or a pair with a named key is refused (201). Three pieces of code existed twice |
| Implement my8ynnp0-w2ylp6, launch 1 | Codex | The whole task, in 23 files. It made the order of the entries independent of the order in which a proxy lists its keys, with a failing test first |
| Review my8zeehb-nlfya1, launch 2 | Claude, $0.98 | Five small findings about comments, order, and naming. Nothing wrong in the behavior |
| Correction my8zhcoi-37gykz, launch 3 | Codex | All five corrected, in 5 files |
| Review my8zyqbq-g19ev3, launch 4 | Claude, $0.96 | Four small findings that touch no behavior. Overruled under decision 164, and corrected in a commit after the session |

## Results

- The final tree 4b71e113 passed all eight jobs on GitHub (run 52576416245), the speed tests included. The commit 56bbbf7 has the same tree.
- Both reviews saw every changed line. The coordinator checked this in their logs with `coverage-by-file.py`.
- The coordinator planted 56 defects in the final tree, at least one for each row of the task that a defect can show. The tests caught all of them.

## What went wrong, and why

- In launch 3, Codex ran the static checks and no tests. It took the rule against `bun run check` to cover the tests. The coordinator and GitHub ran them before the last review. The next task has to say that each launch runs the tests after its last change. This is on the list of follow-ups.
- Two reviews found imports and functions out of the order that their files keep. No gate checks the order of imports. A lint rule for it belongs to issue 61.

## Account of session my8ybcoz-z6b7hs

`tl account` compared the final tree with the session. Its check of itself passed, and it is complete.

1. implementer (op my8ynnp0-w2ylp6), 23 paths
2. correction 1 (op my8zhcoi-37gykz), 5 paths
