# R14 session record

Task: [R14](2026-12-27-r14-url-type-and-gates-task.md), with a spike as a patch. The owner approved one task review and four launches on 2026-12-27, and decided two questions of the task review on 2026-12-28. All launches were used.

| Step | Client | Result |
| --- | --- | --- |
| Task review my6t402i-161cw0 | Claude, $2.13 | Nine findings. The first was a case in which the type of a URL is false. The owner wanted a sound type (172, 173), and the spike got one |
| Implement my7dntfs-wiwwrq, launch 1 | Codex | The whole task, in 27 files. It closed two more ways to a false type, and reported a third in a file outside the task |
| Review my7ede1r-n04zns, launch 2 | Claude, $1.50 | Four findings. The two major ones were the third way, which a ruling had asked it to raise, and a fourth. One was overruled, because the example in it compiles |
| Correction my7epk85-rs45yx, launch 3 | Codex | The other three corrected, in 7 files |
| Review my7f7425-77j2n9, launch 4 | Claude, $1.47 | One minor finding, a gap in a test. Overruled under decision 164, and corrected in the next session, where a review reads it |

## Results

- The final tree 63d8289a passed all eight jobs on GitHub (run 52322321054), the speed tests included. The commit has the same tree.
- Both reviews opened every changed file, 27 and 28. The coordinator checked this in their logs with `coverage.py`.
- The coordinator planted 37 defects in the final tree. The tests caught all of them.
- The prepared entries for Effect, neverthrow and fp-ts compile on it.

## The ways to a false type

None of them needed a cast. The first two were found before the session, one by the task review and one by the coordinator.

| What a program did | What the types say now |
| --- | --- |
| Gave the query the type `{}` or `object` | A URL with or without a query |
| Hid the slash at the end with a type of its own | Both ends |
| Assigned a route to `AnyRoute`, and from there to the type of another route | The compiler refuses it |
| Named the type of a query, and left the query out | The compiler asks for the query |
| Assigned a conversion to `AnyConversion`, and from there to another conversion | The compiler refuses it |
| Named a type narrower than `NoQuery`, and left the query out | The compiler asks for the query |

## What went wrong, and why

- The first two rounds on GitHub failed. In the first, one line was too long, because the coordinator pushed before the lint had answered. Pushing and checking are now separate steps.
- In the second, the speed test for a URL with a `#` failed on Node 24.0.0. The workload copied the URL in each call, and such a copy gets much slower above about 100,000 characters. The reader itself is linear. The workload now makes the URL once.
- The sweep of written URLs had no route whose query was left out, although a value in it was called `noQuery`. Nobody had compared the sweep with the table of the task.

## Account of session my7dnkvy-fwmg3t

`tl account` compared the final tree with the session. Its check of itself passed, and it is complete.

1. implementer (op my7dntfs-wiwwrq), 27 paths
2. correction 1 (op my7epk85-rs45yx), 7 paths
