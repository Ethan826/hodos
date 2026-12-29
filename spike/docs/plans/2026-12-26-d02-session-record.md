# D02 session record

Task: [D02](2026-12-26-d02-texts-and-package-task.md), with a spike as a patch. On 2026-12-26 the owner approved four launches, and then the landing on `main`. The release of 1.1.0 waits for D03.

| Step | Client | Result |
| --- | --- | --- |
| Task review my4y4m2j-2yucas | Codex | Stopped by the safety filter of its provider, with no findings |
| Task review my4zhvb1-g1jkce | Claude, $1.77 | Nine findings on the task and the spike. The coordinator answered each one in the task |
| Implement my50sgrk-m53uw3, launch 1 | Codex | The whole task. Codex also simplified the lenient URL reader, and made the Windows probe refuse malformed output |
| Review my518m4a-sb3qur, launch 2 | Claude, $1.21 | Six findings on comments and test titles |
| Correction my51cq7s-etcjlg, launch 3 | Codex | All six |
| Review my51o1so-rk06pi, launch 4 | Claude, $1.33 | Four points about comments. The owner overruled them for the session, and their fixes landed in a commit of their own |

## Results

- GitHub run 52023585116 passed the final tree of the session on all eight jobs. They cover Node 22.0.0, 24.0.0 and 26.6.0, and real Windows. The local tests, without the speed tests, were 1,978.
- The coordinator compared 4.6 million calls on the code of launch 1 with 1.0.1, among them `uploadSegment` for every code point in four places of a name. The only differences were the ones that the task asks for.
- The coordinator also broke that code on purpose in 15 ways, and a test failed each time. Launch 3 changed only comments and two test titles.
- The speed is that of 1.0.1. In two measurements each, 200,000 joins with `append` took 47 and 46 ms in 1.0.1, and 46 and 46 ms now. 200,000 parses took 428 and 430 ms, and 432 and 424 ms now.

## What went wrong, and why

- The task said that one test covers every target, and that test covers POSIX alone. No test had the code `WhiteSpace` in an adapter or a path service. The coordinator had not compared the table in the task with the tests. A new test now calls every entry.
- The answers for the packed library were in a JavaScript file that neither the lint nor the type checks read. The review of the task found it. The answers are now TypeScript, and the lint refused two of their lines at once, because only an entry point may run an Effect.
- The test that runs those answers then failed in two rounds on GitHub's Windows machines. `bun build --no-bundle` printed no code there. The coordinator blamed a file path at first, without evidence, and lost a round. The test now uses the TypeScript compiler.

## Limits that stay

- Two sentences of the README are wrong on `main` until the coordinator corrects them: the lowest version of Node, and the characters that `url.parseLenient` reads.
- The Unicode version of the runtime decides which characters `uploadSegment` refuses as format characters.
- A name can still be padded with repeated " .", as in `a . . . .exe`.

## Account of session my50s8mk-lkwmd3

`tl account` compared the landed commit with the session. Its check of itself passed, and it is complete.

1. implementer (op my50sgrk-m53uw3), 64 paths
2. correction 1 (op my51cq7s-etcjlg), 21 paths
