# G02a session record

Task: [G02a](2026-12-27-g02a-corpus-and-oracles-task.md), with a spike as a patch. On 2026-12-27 the owner approved one task review and four launches.

| Step | Client | Result |
| --- | --- | --- |
| Task review my67e88p-q2rfv3 | Claude, $1.91 | Twelve findings. The worst was that nothing noticed a failing run on Bun |
| Implement my67plx8-2u1lyk, launch 1 | Codex | The whole task, from the spike. It closed three gaps: a new field in a wrong-anchor failure, three equal answers written as four, and an unknown command that passed as `check` |
| Review my68ih1i-usy7s5, launch 2 | Claude, $1.09 | Six findings, none on behavior. The major one was an import on the last line of a file |
| Correction my68mm68-2h2ukh, launch 3 | Codex | All six |
| Review my692ooo-671tbp, launch 4 | Claude, $0.90 | Two minor findings on how a repeated character is written. The owner overruled them for the session. They are fixed in a commit of their own |

## Results

- The tree of the last launch passed the local check with 2,250 tests, none skipped, and all eight jobs on GitHub (run 52160024697), the speed tests included.
- With the fix and the documents, the local check has 2,251 tests. 200,000 generated texts come back from their written form unchanged.
- The coordinator planted 18 defects in the gates of this session, in the spike and in both trees. All were caught.
- Bun 1.5.0 has Unicode 18.0 on Linux and Windows, and that of the system on macOS, which is 17.0 on macOS 26. All 5,223 answers are the same for 17.0 and 18.0. Between 15.1 and 16.0, one sampled character has another answer, U+0320.

## What went wrong, and why

- The first round on GitHub failed on Bun, and its log did not say why, because the program wrote the differences to `stdout`. It writes them to `stderr` now.
- No lint rule refuses an import below other code. Issue 61 asks for one.

## Account of session my67pa0r-byqq4s

`tl account` compared the final tree with the session. Its check of itself passed, and it is complete.

1. implementer (op my67plx8-2u1lyk), 24 paths
2. correction 1 (op my68mm68-2h2ukh), 8 paths
