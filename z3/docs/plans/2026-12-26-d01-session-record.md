# D01 session record

Task: [D01](2026-12-25-d01-defects-task.md), with a spike as a patch. The owner approved the landing and the release of 1.0.1 on 2026-12-26.

| Step | Client | Result |
| --- | --- | --- |
| Task review my4qdke6-p88i5e | Codex | Eight findings on the task and the spike, all taken |
| Implement my4r3zet-w7xf3g, launch 1 | Codex | The whole task, and then "Work incomplete". The owner approved a back-up, and the work came back as a logged change |
| Implement my4ryxwo-mdxx2p, launch 2 | Codex | `directory` keeps an item that is `undefined` or `null` |
| Review my4sid0n-sufqve, launch 3 | Claude, $0.28 | One major finding, the slow `append`, which the coordinator had measured. One minor finding, that no gate sees it |
| Correction my4sjxbj-t63xtt, launch 4 | Codex | The major finding, and 15 public comments that still had the old rule |
| Review my4sxwbx-x03ws9, launch 5 | Claude, $0.70 | Three points about comments. The owner overruled them for the session, and their fixes landed in a commit of their own |

The owner approved three launches at first, and two more after launch 1.

## Results

- GitHub run 51995158217 passed the final tree of the session on all seven jobs, on Node 24.0.0, Node 26.6.0 and real Windows. The local tests, without the speed tests, were 1,824.
- `uploadSegment` refuses 6,656 generated escapes that write a character in more bytes than it needs, in both letter cases and with both percent signs. Names such as `50%fat-milk.jpg` still pass.
- The least CPU time of five runs, measured twice: 200,000 joins with `append` took 53 and 47 ms in 1.0.0, and 46 and 46 ms now.
- The coordinator broke the final tree on purpose in 29 ways, and a test failed each time.

## What went wrong, and why

- 1.0.0 was published with a gap in `uploadSegment`. The rule listed the forms of two and three bytes, and the tests had only the forms in the list. A sweep over every first byte now checks the rule.
- The first draft of the task refused every escape from `%f8` to `%ff`, and with them names such as `20%fee.pdf`. Only a list of ordinary names showed that.
- The first check for holes compared two counts. A hole and an added property canceled, and `safeDirectoryFrom` threw. The review of the task found it.
- Launch 1 was lost because the task allowed one full test run. Codex fixed the failure that the run had found, could not run the tests again, and wrote "Work incomplete".
- Launch 1 also dropped an `undefined` name without a failure, and launch 2 made `append` 17 times slower. All tests passed both times. The coordinator found both by comparing the tree with 1.0.0.
- The speed tests compare a size with a greater size, so they do not see that everything became slower. A gate with a fixed limit is follow-up work.

## Limits that stay

- `directory` skips a hole, because it cannot fail. A later release refuses it.
- An array that runs code of its own when it is read, such as one behind a `Proxy`, is outside the checks.
- `uploadSegment` answers by the Unicode version of the runtime for a joiner or a style selector.

## Account of session my4r2hdg-z5uw71

`tl account` compared the landed commit with the session. Its check of itself passed, and it is complete.

1. implementer (op my4r3zet-w7xf3g), 33 paths
2. back-up to the start, 33 paths, with the owner's approval
3. logged change (op my4rvxac-p469ty), the same 33 paths, put back unchanged
4. implementer (op my4ryxwo-mdxx2p), 2 paths
5. correction 1 (op my4sjxbj-t63xtt), 18 paths
