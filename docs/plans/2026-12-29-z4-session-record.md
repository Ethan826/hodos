# Z4 session record

Task: [Z4](2026-12-29-z4-extend-task.md), with a spike as a patch. The owner approved one task review and four launches (209). All four launches were used. The numbers in parentheses are those of the owner's decisions, which are not in this repository.

| Step | Client | Result |
| --- | --- | --- |
| Task review my9gl6tz-pg09uu | Claude, $1.17 | Eleven findings, all answered. The most useful ones named tests that a weaker version would pass. `extend` and `map` had been tested only on POSIX trees |
| Implement my9h9q7b-2qpxnn, launch 1 | Codex | The whole task, in 20 files. It removed a second lookup of each name, and put the checks of the arguments of `extend` and `map` in one function |
| Review my9hzvmy-ewi0vn, launch 2 | Claude, $1.39 | Eight findings, and no fault in the behavior. Seven went to the correction. One is left for Z5 |
| Correction my9i3k4z-nyzsee, launch 3 | Codex | All seven corrected, in 4 files. Tarlatan counted the launch as unusable |
| Back-up, and the files of launch 3 as a logged change | Coordinator | Approved by the owner (210). The coordinator changed nothing in the files |
| Review my9j0y7h-6c98u3, launch 4 | Claude, $1.33 | Six findings, and no fault in the behavior. One was major, because a comment was false. The owner agreed that the coordinator overrules all six (211) and corrects them in a commit after the session |

## Results

- The final tree fe6bb4dd passed all eight jobs on GitHub (run 52662272614), the speed tests included. The commit 03ea0dc has the same tree.
- GitHub run 52662268193 caught all 54 planted defects and passed the 64 tests of types of the spike, which also cover the adapters for other libraries.
- Both reviews saw every new line of more than 25 characters, as `coverage-by-file.py` shows.
- No independent reviewer has read the commit 6dd2f5b yet. The review of Z5 has to read it.

## What went wrong, and why

- The comment of `IsUnion` said that the result for `any` is `boolean`. The compiler gives `false`. The sentence came from the coordinator's spike of Z3. Codex took it out twice, and the coordinator put it back twice without asking the compiler. The types worked as they should. The script `ask-types.sh` now asks the compiler about such claims, for private types too.
- Codex ran `bun run check` in launch 3, although the task forbade it. The brief of Tarlatan offers that command. The disk test cannot pass in the sandbox of Codex, so Codex wrote "Work incomplete". The task of Z3 had named this failure as expected, and the coordinator had left the sentence out of this task.
- Launch 1 replaced a case in the tests of types by an easier one, and its handoff said that every case was retained. The coordinator found it by reading the difference. The case is back.
- Four new defects looked as if the tests had missed them. The tests had failed, but with another error than the list of defects expected. The list is corrected.

## Left for later sessions

- Z5: `fill` gives `undefined` in the place of a value when its list is too short. In `traverse`, which comes in Z5, a library that the caller chose makes that list.
- Z5 and Z6: the cases for `safeTraverse`, `safeSequence`, Effect, neverthrow, and fp-ts come back into the tests of types.
