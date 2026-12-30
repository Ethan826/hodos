# U03 session record

Task: [U03](2026-12-27-u03-wide-devices-task.md), with a spike as a patch. On 2026-12-27 the owner approved one task review and four launches. Two launches were used.

| Step | Client | Result |
| --- | --- | --- |
| Task review my6g1h09-vstgw4 | Claude | Eight findings. The coordinator corrected the task and the spike, and added a test row for each of two gaps |
| Implement my6g95u2-2v9dcx, launch 1 | Codex | The whole task. The disk test failed with `EPERM` in its sandbox, as the task expected |
| Review my6goycf-3j88q4, launch 2 | Claude, $0.58 | No fault in the behavior or the tests, and two small points on comments. The owner overruled them for the session. They are fixed in a commit of their own |

## Results

- The tree of launch 1 passed the local check with 2,346 tests, none skipped, and all ten jobs on GitHub (run 52185247033), the speed tests and the random run included.
- The coordinator planted ten defects. All were caught.
- Of 27,783 names, 462 have another answer than in 1.1.1. Each of them becomes the name of a device under NFKC.
- The speed is that of 1.1.1.

## What went wrong, and why

- The comment on `uploadSegment` did not say that `NUL•txt` passes. The task asked for that sentence only in the README, so the implementer had no reason to add it. A task that settles an exception has to name every text that states the rule, the public comments included.

## Account of session my6g8xzg-19dfy1

`tl account` compared the final tree with the session. Its check of itself passed, and it is complete.

1. implementer (op my6g95u2-2v9dcx), 23 paths
