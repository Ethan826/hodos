# E03 session record

Task: [E03](2026-12-25-e03-growth-tests-task.md), with a spike as a patch. Landed on 2026-12-25, with the owner's approval.

| Step | Client | Result |
| --- | --- | --- |
| Task review my3busaa-sz6kdb | Codex | Ten findings on the task and the first spike, all taken |
| Implement my3c49vq-xlkzqb, launch 1 | Codex | The whole task, from the spike |
| Review my3ch77x-gfr2bl, launch 2 | Claude, $0.54 | Three minor findings and two nits, all taken |
| Correction my3cj097-mjzn6m, launch 3 | Codex | The five findings |
| Logged change | Coordinator, with the owner's approval | One test starts at 3,000 names, and not at 1,500 |
| Review my3d8rj2-fg818a, launch 4 | Claude, $0.48 | Two minor findings. The owner overruled them for the session, and their fixes landed in a commit of their own |

Four launches of at most four.

## Results

- The check passed with 1,799 tests on macOS with Node 26.6.0 and 24.0.0, and on GitHub in run 51833730677: the four runners with Node 26.6.0, and a new job with Node 24.0.0. Both
  jobs on real Windows passed too.
- In four rounds on GitHub, no workload grew more than 45 times in CPU time, where the limit is 100, or more than 5.7 times in peak memory, where the limit is 9.
- Four parts of the library were made quadratic on purpose, three times each, on the final tree. The growth limit refused each one, at 222 to 670 times.

## What went wrong, and why

- The old limits left little room between linear and quadratic work. Nobody had measured how much one step in the cost could add.
- Two tests of the first spike would have passed with the bug that they were for. The task review found them.
- The coordinator started one test at 1,500 names after a single measurement of 159 with a slow reader. Repeated runs gave 65 to 161. A deliberate bug has to be measured more than once when
  the test compares times.

- The last check before the landing failed once on Node 24.0.0. One sample of `strictSeparators` ran past its limit of 12 seconds. The Mac had a load of about 65 on 10 cores from other
  work. The same sample needs about 4 seconds of CPU on Node 24.0.0, 24.13.0 and 26.6.0, and under that load it took up to 12 seconds of clock time on each. The Mac
  stayed busy, so the check was not run there again. GitHub ran the full check on the pull request that landed E03, and the Mac ran everything but the speed tests.
  The time limit counts clock time, so a very busy machine can still fail it.

## What the new limits do not see

- Code that takes several times as long at every size. The tests look only at growth.
- A jump of more than 3 times in memory within one doubling, while the total stays at or below 9.

## Account of session my3c44p9-73hle3

- Session: my3c44p9-73hle3, closed
- Base: b52b4379a47a01ea484a2f2b8ed9aba60048ea36
- Final tree: 5cc03c62c1666674b39419c14da18dbde4b606e6
- Self-check: passed
- Complete: yes
- Not covered: ignored and excluded files are never in a kept tree
- Not covered: anything outside the snapshots is not covered
- Not covered: a case-only rename on a case-insensitive file system may not reach the tree

### Rows

1. implementer, at 2356 (op my3c49vq-xlkzqb): 2b488611899ce71bec302405ab557c6040a8383a to 48fc762626cc74eea298e2a0eb698ac3791825f0, 9 paths
2. correction 1, at 2394 (op my3cj097-mjzn6m): 48fc762626cc74eea298e2a0eb698ac3791825f0 to 6dbec4dadbd45c9c8c5f7898b212e24ec1e105ce, 8 paths
3. logged change, at 2403 (op my3d1jj1-r3m337): 6dbec4dadbd45c9c8c5f7898b212e24ec1e105ce to 5cc03c62c1666674b39419c14da18dbde4b606e6, 1 paths

### Justification

- row 1, implementer: task `/Users/ethan/Desktop/projects/hodos-state/my3c44p9-73hle3.task.md`, digest add0cd26808433d5325aa4e854c30f14d894852b072c6becca45ed3e785f1df8
- row 1, implementer: prior work present at open: none
- row 2, correction 1: corrects review my3ch77x-gfr2bl
- row 2, correction 1: findings copy `/Users/ethan/Desktop/projects/hodos-state/my3c44p9-73hle3.my3ch77x-gfr2bl.f160d2a6b068229c2dc8fcde0e15ff285f5dd613c895325c3cf2c46322bddfd8.findings.md`
- row 2, correction 1: finding my3ch77x-gfr2bl:F1 (minor), path `tools/gates/cost-sample.fixtures.ts`: answered by correction 1; not overruled; no settlement recorded
- row 2, correction 1: finding my3ch77x-gfr2bl:F2 (minor), path `tools/gates/cost-sample.test.ts`: answered by correction 1; not overruled; no settlement recorded
- row 2, correction 1: finding my3ch77x-gfr2bl:F3 (minor), path `test/facade/name-arbitrary.ts`: answered by correction 1; not overruled; no settlement recorded
- row 2, correction 1: finding my3ch77x-gfr2bl:F4 (nit), path `tools/gates/cost-sample.fixtures.ts`: answered by correction 1; not overruled; no settlement recorded
- row 2, correction 1: finding my3ch77x-gfr2bl:F5 (nit), path `tools/gates/win32-cost.fixtures.ts`: answered by correction 1; not overruled; no settlement recorded
- row 2, correction 1: no owner's notes
- row 3, logged change: note: Approved by the owner on 2026-12-25. One number. With a reader that copies its list for each name, the test 'reads many names without per-name copying' gave 65 to 161 from 1,500 names, so it could pass the limit of 100. From 3,000 names it gives 154 to 239, and the real reader 9 to 33, on Node 26.6.0 and 24.0.0.
- row 3, logged change: names no finding
