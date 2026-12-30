# E04 session record

Task: [E04](2026-12-25-e04-not-text-task.md), with a spike as a patch. The owner approved the landing on 2026-12-25.

| Step | Client | Result |
| --- | --- | --- |
| Task review my3jz6lq-oydzec | Codex | Ten findings on the task and the first spike. Nine taken |
| Implement my3kl3x5-3q8c0b, launch 1 | Codex | The whole task, from the spike |
| Review my3lc6up-o0o9z7, launch 2 | Claude, $0.66 | One major and one minor finding, both in the gate tests |
| Correction my3lph36-21w43r, launch 3 | Codex | Both findings, and a lint rule |
| Review my3m1m10-b2c59g, launch 4 | Claude, $0.88 | Six minor findings on readability |
| Correction my3og0x9-jthxai, launch 5 | Codex | The six findings |
| Review my3orfvd-srqbtv, launch 6 | Claude, $1.18 | Two minor findings. The owner overruled them for the session, and their fixes landed in a commit of their own |

The owner approved four launches at first, and two more after launch 4.

## Results

- GitHub run 51870746807 passed the final tree of the session on all seven jobs, with 1,822 tests on each of the five check jobs. No speed test grew more than 35 times, where the limit is 100.
- A list such as `[".."]` is refused, and so are 19 other kinds of value that are not text and 14 that are not lists, by every function that reads text, in all four entries.
- A program can export every function on TypeScript 6.0.3 and 5.4.5. The release candidate gave 25 errors in the main entry, 91 in the entry for Effect, 71 for fp-ts and 5 for neverthrow on
  6.0.3, for a program that exports each function, its results and the parts of its failures.
- The coordinator broke the final tree on purpose in 24 ways, and a test failed each time.

## What went wrong, and why

- The candidate was published with both faults. No test passed a value that is not text, although `docs/research.md` asks for the refusal, and no test compiled a program that writes declarations. Both tests
  exist now.
- The first spike exported the helper type `Coded` by mistake, which gave the main entry 79 errors. Its own test did not see it, because the test exported results and not the failures inside them.
- Three tests of the first spike would have passed with the bug that they were for. The task review found them.
- The new declaration test failed on both Windows check jobs, because Windows gives the temporary folder a short name such as `RUNNER~1`. The Mac cannot show that. Nine other calls in `tools/gates` were of the
  same kind, and the coordinator's first search for them had failed without being run again. The lint of gate tests and fixtures now refuses the call.
- Three reviews in a row found new minor points about comments and repeated code. None was about behavior.

## Limits that stay

- `win32.drive` trusts its type.
- An array that runs code of its own when it is read, such as one with a replaced `map`, can still get around the checks.

## Account of session my3kkezg-90o7h7

- Session: my3kkezg-90o7h7, closed
- Base: c9ed0b799ddd221bb627c4d986a56a797727cd12
- Final tree: 7ce5ebfcc0957e21f0c31496483457c577159462
- Self-check: passed
- Complete: yes

### Rows

1. implementer, at 2475 (op my3kl3x5-3q8c0b): 19892fad75f96493c2138c212075a63b50ab301e to 4694778c82cddeba47890b46b4241643166d9a3e, 52 paths
2. correction 1, at 2509 (op my3lph36-21w43r): 4694778c82cddeba47890b46b4241643166d9a3e to e1cbe6877b4b7db67cd0d9f4b6831f0994c985e9, 10 paths
3. correction 2, at 2540 (op my3og0x9-jthxai): e1cbe6877b4b7db67cd0d9f4b6831f0994c985e9 to 7ce5ebfcc0957e21f0c31496483457c577159462, 12 paths
