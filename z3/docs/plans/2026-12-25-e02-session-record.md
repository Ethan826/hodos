# E02 session record

Task: [E02](2026-12-25-e02-native-schemas-task.md), with a spike as a patch. Landed on 2026-12-25, with the owner's approval.

| Step | Client | Result |
| --- | --- | --- |
| Task review my2zb6qp-nvfywp | Codex | Eleven findings on the task and the first spike, all settled before the first launch |
| Implement my305yvc-khg5oz, launch 1 | Codex | The whole task, from the spike |
| Review my30n9cd-ulunnh, launch 2 | Claude, $0.44 | Two minor findings and two nits. Three were taken. The fourth asked for `toSorted`, which this project cannot compile |
| Correction my30p1nc-qrjq1a, launch 3 | Codex | The three findings |
| Review my311l8f-dgaj5, launch 4 | Claude, $0.37 | One minor finding, on a repeated line |
| Correction my332ngo-yxusow, launch 5 | Codex | The line is in one helper |
| Logged change | Coordinator, with the owner's approval | Tests only: names are built and not filtered |
| Review my3a2y69-8totbp, launch 6 | Claude, $0.48 | One minor finding, on the new generator. The owner overruled it for this session |

The owner approved four launches at first, and two more after launch 4.

## Results

- `native.PathFromString` and `native.SegmentFromString` in `hodos-path/effect`.
- `win32.safeSegment`, `win32.safeShare`, `NativePaths` and the Windows readers no longer throw on Node 24 for a very long name.
- The check passed with 1,790 tests on macOS with Node 26.6.0 and 24.0.0, and on the four runners of GitHub with Node 26.6.0, in run 51812492289, where both jobs on
  real Windows passed too.
- The coordinator made nine changes on a copy of launch 1's tree, one at a time, and each one failed a test.

## What went wrong, and why

- `package.json` promises Node 24, and nothing ran on it. The first run of the whole check there found the overflow.
- In the first spike, an annotated schema compiled without `Paths` and failed when it ran. The task review found it.
- A test from E01 made random names from all letters, so it sometimes made `con`. It passed every earlier check by chance.
- The coordinator defended `.filter` on random text. The owner saw that such a filter retries without limit.

## Left for the next task, before 1.0

- A job on Node 24.0.0 on GitHub. It ran twice and failed twice: once for the name above, and once in the growth test `copying`. On Node 24.13.0 the cost per name jumps
  once near 16,384 names and is level on both sides, so one doubling can look like too much growth. The test needs a new design. No limit was changed.
- Until then, the coordinator runs the whole check on Node 24.0.0 by hand before each landing.
- Finding F1 of the last review: a made name of two or more characters never starts with a letter.

## Account of session my305tq7-4hlrnh

- Session: my305tq7-4hlrnh, closed
- Base: b828cfc5cb054e826d66bd5c241a92d8381828e4
- Final tree: 4593e3bcbacedadb9d2acc66d1f7456f8670c02a
- Self-check: passed
- Complete: yes
- Not covered: ignored and excluded files are never in a kept tree
- Not covered: anything outside the snapshots is not covered
- Not covered: a case-only rename on a case-insensitive file system may not reach the tree

### Rows

1. implementer, at 2218 (op my305yvc-khg5oz): bb132b849810be1c688d0b1c946e46f9a2c452d2 to e69897c82f6539f7abfee94c3fd50057d0ca727c, 10 paths
2. correction 1, at 2257 (op my30p1nc-qrjq1a): e69897c82f6539f7abfee94c3fd50057d0ca727c to 21e818e9dde69ed806737b3a2d81a9f5d0aebb79, 3 paths
3. correction 2, at 2296 (op my332ngo-yxusow): 21e818e9dde69ed806737b3a2d81a9f5d0aebb79 to f3ebf38ee459ee8b65f5847156630add57d86b1d, 1 paths
4. logged change, at 2305 (op my36txug-949yzc): f3ebf38ee459ee8b65f5847156630add57d86b1d to 4593e3bcbacedadb9d2acc66d1f7456f8670c02a, 6 paths

### Justification

- row 1, implementer: task `/Users/ethan/Desktop/projects/hodos-state/my305tq7-4hlrnh.task.md`, digest f9d3ba4b350bc4a0ce207b77c6b165aab89db1f74814d8d2f56da376cd4e0c09
- row 1, implementer: prior work present at open: none
- row 2, correction 1: corrects review my30n9cd-ulunnh
- row 2, correction 1: findings copy `/Users/ethan/Desktop/projects/hodos-state/my305tq7-4hlrnh.my30n9cd-ulunnh.c18dd7e43b5c2aae8e972df0a6094e861a6e44edf1b249255d91c893cd433cfc.findings.md`
- row 2, correction 1: finding my30n9cd-ulunnh:F1 (minor), path `src/facade/effect/index.ts`: answered by correction 1; not overruled; no settlement recorded
- row 2, correction 1: finding my30n9cd-ulunnh:F2 (nit), path `src/domain/win32-names.ts`: answered by correction 1; not overruled; no settlement recorded
- row 2, correction 1: finding my30n9cd-ulunnh:F3 (minor), path `test/facade/native-schemas.test.ts`: answered by correction 1; not overruled; no settlement recorded
- row 2, correction 1: finding my30n9cd-ulunnh:F4 (nit), path `tools/gates/adapter-types.test.ts`: left out; not overruled
- row 2, correction 1: no owner's notes
- row 3, correction 2: corrects review my311l8f-dgaj5
- row 3, correction 2: findings copy `/Users/ethan/Desktop/projects/hodos-state/my305tq7-4hlrnh.my311l8f-dgaj5.fee160a44d4a56d17772733e1e31dd6d3baf13e6820668163f3b7d0cb38453ba.findings.md`
- row 3, correction 2: finding my311l8f-dgaj5:F1 (minor), path `src/facade/effect/native-schemas.ts`: answered by correction 2; not overruled; no settlement recorded
- row 3, correction 2: no owner's notes
- row 4, logged change: note: Approved by the owner on 2026-12-25. Tests only. A generator made names such as con, which Windows reserves, so about one check in twenty failed (GitHub run 51799845912). It now makes only letters a to m. Three facade tests and url-grammar filtered random text, which retries without limit. They now build valid names from parts.
- row 4, logged change: names no finding
