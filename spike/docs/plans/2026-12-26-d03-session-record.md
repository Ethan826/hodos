# D03 session record

Task: [D03](2026-12-26-d03-values-and-gates-task.md), with a spike as a patch. On 2026-12-26 the owner approved one task review and four launches, and then the landing on `main`. With D02 and D03, all the code planned for 1.1.0 has landed. The owner decides on the release separately.

| Step | Client | Result |
| --- | --- | --- |
| Task review my54ktho-4a97cq | Claude, $2.48 | Twelve findings. Tarlatan did not count the review, because Claude could not open its own copy of the patch. It had read the same patch in the worktree |
| Implement my559s16-u4hsmw, launch 1 | Codex | The whole task, and two faults of the spike found and fixed |
| Review my55uwgg-u0ttx8, launch 2 | Claude, $1.26 | Five findings on style and comments |
| Correction my55yrxa-u69534, launch 3 | Codex | Four of the five. The lint refused the fifth |
| Review my56dww4-tjb66b, launch 4 | Claude, $1.54 | Six findings, and no fault in behavior. The owner overruled them for the session. Four are fixed in a commit of their own |

## Results

- GitHub run 52038042327 passed the final tree of the session on all eight jobs. The local tests, without the speed tests, were 2,196.
- The coordinator compared 69,478 calls with 1.0.1, with 30 kinds of value in every argument. Each difference is a wrong value that now gives its code, or a change of D02.
- The coordinator broke the new checks on purpose in 18 ways, and tests failed each time. In 17 cases an assertion failed. In the other, a valid join of URL paths threw.
- `append` is slower than in 1.0.1, because it now checks both paths: 200,000 joins took 81 to 84 ms, and 46 to 47 ms in 1.0.1. 200,000 parses took 538 to 556 ms, and 417 to 425 ms in 1.0.1. The owner had accepted a slower `append`.

## What went wrong, and why

- The spike decided in the facade which paths `append` and `equals` take, although `AGENTS.md` forbids that. The gate for layers checks imports, and cannot see where a decision is made. The review of the task found it.
- Every refusal of one kind shared one `expected` record. A program that changed the record changed all later failures. The tests looked at one refusal at a time. Codex found it in launch 1, and a test now changes a failure and looks at the next one.
- The message of an Effect schema repeated a wrong anchor or endpoint. The coordinator's fix still repeated a word that is right for another target, and Codex found that in launch 1.
- A speed test still expected `directory` to skip holes. The agent that wrote the spike may not run the speed tests, and nothing told it to look for those that call a function it changed. The rules for agents now say so.

## Limits that stay

- The six signatures of `append` are written in two modules. One function for both would have 50 lines, and the lint allows 30.
- `posix.EqPath` compares two Windows paths when a program without types passes them. It throws only for paths of two targets.
- A path that was forged by reflection with the private symbol is accepted, as before.
- `docs/architecture.md`, the README and `docs/examples.md` do not describe these changes yet.

## Account of session my559im8-2959xh

`tl account` compared the landed commit with the session. Its check of itself passed, and it is complete.

1. implementer (op my559s16-u4hsmw), 94 paths
2. correction 1 (op my55yrxa-u69534), 5 paths
