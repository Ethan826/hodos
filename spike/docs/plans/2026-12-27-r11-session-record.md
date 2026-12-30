# R11 session record

Task: [R11](2026-12-27-r11-conversions-task.md), with a spike as a patch. On 2026-12-27 the owner approved one task review and four launches. All four were used.

| Step | Client | Result |
| --- | --- | --- |
| Task review my6ju5w5-4h7xe0 | Claude, $0.15 | Nothing was read. The files came through `--include`, and a Claude reviewer cannot read those copies |
| Task review my6jv9jz-rasyxd | Claude, $1.88 | Nine findings. The major one was right: the tests for wrong kinds of values were planned for session 2 only |
| Implement my6k4092-fag3kj, launch 1 | Codex | The whole task, and real gaps closed, such as a pair whose iterator was replaced. It also put the data into classes and gave `oneOf` a stricter type |
| Review my6kia89-eg6fv5, launch 2 | Claude, $0.93 | Two major findings, the two changes that rulings R5 and R6 refuse |
| Correction my6kl9bg-lmmbyl, launch 3 | Codex | Both undone, and the rest kept |
| Review my6kq08r-j2p75k, launch 4 | Claude, $1.74 | No blocking defect, and ten small points. Nine are corrected in session R12, where a review reads them. One is a question for the owner |

## Results

- The final tree 46765aee passed all eight jobs on GitHub (run 52199288369), the speed tests included.
- Both reviews opened all 29 changed files. The coordinator checked this in their logs with `coverage.py`.
- The coordinator planted 33 defects in the tree of each launch. Each made a test fail, one of them with a `TypeError`.
- With the code of the later sessions on top, 429 tests and 67 tests of the gates pass.

## What went wrong, and why

- `oneOf(...names)` stopped compiling for a list from a variable, and all jobs on GitHub were still green. No test of this session calls `oneOf` in that way. The code of the later sessions showed it. The coordinator now tests every tree under the code that follows it.
- The task did not say that private data stays behind a symbol. The task of R12 says it.

## Account of session my6k3p3i-ttfi6g

`tl account` compared the final tree with the session. Its check of itself passed, and it is complete.

1. implementer (op my6k4092-fag3kj), 29 paths
2. correction 1 (op my6kl9bg-lmmbyl), 5 paths
