# A01 session record

Task: [A01](2026-12-22-a01-known-attacks-task.md), with [its mutants](2026-12-22-a01-mutants.md).
Landed as e259056 on 2026-12-23, with the owner's OK to close, land and push.

| Step | Client | Result |
| --- | --- | --- |
| Task review mxznu9qh-lharoh | Codex | Nine findings, all settled in the task |
| Implement mxzo0o0x-x6mmlk, launch 1 | Codex | Work done, but its final message used the marker for unfinished work, so Tarlatan could not use it. The owner approved a back-up |
| Implement mxzwktha-x7q4ie, launch 2 | Codex | The tree of launch 1, unchanged |
| Review my01aox8-3r0zgw, launch 3 | Claude, $0.42 | Two major findings, the two changes of ruling R11, and one minor. All corrected |
| Correction 1 my01bv7y-tuxfwd, launch 4 | Codex | The cost samples, the macOS workflow, and two counters |
| Review my01qouu-1drhxo, launch 5 | Claude, $0.38 | No findings |

Five launches of at most six, and one correction of two. The owner read the change to `src`
and approved it before the first review.

## Results

- 277 attack texts in 41 families are in `test/facade`, and every public function that
  reads text runs on every text of its kind.
- `IPC$` is refused as a share name, in any letter case.
- The check passed on macOS, on `main` and in a fresh export, and in GitHub run 51319166778 on `ubuntu-24.04`,
  `ubuntu-24.04-arm`, `windows-2025` and `windows-11-arm`, with 855 tests, none failed or
  skipped.
- Every mutant of the record failed an assertion on the last tree, and so did nine for the
  correction and fourteen of the older sessions on the cost tests.

## Two changes that were not in the task

The owner approved both on 2026-12-23, as ruling R11.

- "render grows linearly for names" failed on `windows-2025` in run 51293151382, by noise.
  Of 1,178 growth measurements in the logs of two days it was the only one over a limit, and
  two more came within 10%. Each size is now measured three times, and the fastest time and
  the largest memory count. In the next run the closest of 152 measurements was at 0.76 of
  its limit.
- GitHub cancelled most `macos-26` jobs of that night, because no runner was free. That
  runner now has a workflow of its own, weekly and by hand.

## What the checks and reviews missed, and why

- The task did not say what completes the implementer's work, though W01 had lost a launch
  for that reason and L01's task said it. The coordinator left it out. The draft tasks that
  follow now have it, and the Skills backlog proposes it for the coordinator's skill.
- W01 landed cost tests that took one sample at each size. Its four rounds on Windows
  passed, and nobody asked how often one sample breaks a limit. The logs could have shown it.
- The first draft of ruling 9 claimed more than its test did. The task review found it.

## Limits

- An accepted row of the table is not a defense. Its reason says what protects the caller.
- The reviews could read files and could not run commands.
- One clean run after the change does not show how rare a failure by noise now is.
- What Windows does with these names is for issues 3 to 6.

## Account

### Account of session mxznzmne-kweju8

- Session: mxznzmne-kweju8, closed
- Base: db21ac2b0bc689936d3f15cd527d5d00baeaa16d
- Final tree: 0b047a1655cd7b39f3b9395584273c48976b77ec
- Self-check: passed
- Complete: yes
- Not covered: ignored and excluded files are never in a kept tree
- Not covered: anything outside the snapshots is not covered
- Not covered: a case-only rename on a case-insensitive file system may not reach the tree

#### Rows

1. implementer, at 1094 (op mxzo0o0x-x6mmlk): e43bd2e4475c6ca94d6eb869d15e35433bafddc7 to ab0c40861194f8fae110c29f6799bddc67850cf1, 22 paths
2. back-up, at 1096: ab0c40861194f8fae110c29f6799bddc67850cf1 to e43bd2e4475c6ca94d6eb869d15e35433bafddc7, 22 paths, requested at 1095, target open, keepCount false
3. implementer, at 1109 (op mxzwktha-x7q4ie): e43bd2e4475c6ca94d6eb869d15e35433bafddc7 to ab0c40861194f8fae110c29f6799bddc67850cf1, 22 paths
4. correction 1, at 1146 (op my01bv7y-tuxfwd): ab0c40861194f8fae110c29f6799bddc67850cf1 to 0b047a1655cd7b39f3b9395584273c48976b77ec, 7 paths

#### Justification

- row 1, implementer: task `/Users/ethan/Desktop/projects/hodos-state/mxznzmne-kweju8.task.md`, digest bc2151383c29de2b900869400a0092a35d12c146f2b51e11e3f1c4a11bdeee58
- row 1, implementer: prior work present at open: none
- row 2, back-up: note: Launch 1 finished its work and wrote the marker for unfinished work about the coordinator's steps. The owner approved going back on 2026-12-23. The next launch starts from its tree, ab0c4086.
- row 3, implementer: task `/Users/ethan/Desktop/projects/hodos-state/mxznzmne-kweju8.task.md`, digest bc2151383c29de2b900869400a0092a35d12c146f2b51e11e3f1c4a11bdeee58
- row 3, implementer: prior work present at open: none
- row 4, correction 1: corrects review my01aox8-3r0zgw
- row 4, correction 1: findings copy `/Users/ethan/Desktop/projects/hodos-state/mxznzmne-kweju8.my01aox8-3r0zgw.d7d1abb73ea98d0ecc8fc679e7cb0f33a0f5de7d0bb364f43e3606201a35ae64.findings.md`
- row 4, correction 1: finding my01aox8-3r0zgw:F1 (major), path `tools/gates/cost-sample.fixtures.ts`: answered by correction 1; not overruled; no settlement recorded
- row 4, correction 1: finding my01aox8-3r0zgw:F2 (major), path `.github/workflows/check.yml`: answered by correction 1; not overruled; no settlement recorded
- row 4, correction 1: finding my01aox8-3r0zgw:F3 (minor), path `test/facade/attacks.test.ts`: answered by correction 1; not overruled; no settlement recorded
- row 4, correction 1: owner's notes:

```
Coordinator: correct all three. R11 holds the requirements of F1 and F2 in full. Read it, and do not work from the summaries alone.

- F1: keep growthSamples readable. Name the number of samples and the choice of the fastest time and the largest memory. Write the tests first, with a stand-in for the measuring function, in cost-measurement.test.ts or a file beside it.
- F2: do not start the weekly run at the beginning of an hour, when GitHub delays or drops scheduled runs. In docs/architecture.md also say that GitHub disables a scheduled workflow in a public repository after 60 days without activity, with the link https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows. The coordinator opened that page on 2026-12-23.
- F3: in attack-context.test.ts, build the list of checks and assert that it is not empty, in place of the changing counter. The checks of ruling 9 must still fail an assertion for each request.
- Do not change src, the attack rows or their answers.

Your work is complete when `bun run check` passes on macOS and the handoff is written. The mutants and the runs on GitHub are the coordinator's. List them under the heading "For the coordinator", with the mutants you propose for the new tests. Do not write the words "Work incomplete" anywhere in the final message unless you stopped before your own work was done. Create no handoff file in the repository.
```


#### Paths

### `.github/workflows/check.yml`

- row 4, correction 1: modified 100644 bce4317f10fb487fe944f65027ccdcb0321d0f4f to 100644 d832f79fb18405b90bfcaa257dca88b8336def81; answers my01aox8-3r0zgw:F2

### `.github/workflows/macos.yml`

- row 4, correction 1: added 000000 0000000000000000000000000000000000000000 to 100644 11a0569786f2c610fe36e621d0028e990d22f662

### `README.md`

- row 1, implementer: modified 100644 9fc53cd801aa937b7c77e3f9c5620898326b1632 to 100644 d01f201590ac3721a857d15d46881649b95c9ac4
- row 2, back-up: modified 100644 d01f201590ac3721a857d15d46881649b95c9ac4 to 100644 9fc53cd801aa937b7c77e3f9c5620898326b1632
- row 3, implementer: modified 100644 9fc53cd801aa937b7c77e3f9c5620898326b1632 to 100644 d01f201590ac3721a857d15d46881649b95c9ac4

### `docs/architecture.md`

- row 4, correction 1: modified 100644 116ffc6fcdcbdf4e35f6e47b2e79fe9a56400b99 to 100644 23fb5d65531a4d3465a01149e02795babb5d8bc2

### `src/domain/start.ts`

- row 1, implementer: modified 100644 fbf71d92853cc4c57b9c1d2230dae22f68760224 to 100644 db151eb63f74c3decf3b48a14148956f9c653a8b
- row 2, back-up: modified 100644 db151eb63f74c3decf3b48a14148956f9c653a8b to 100644 fbf71d92853cc4c57b9c1d2230dae22f68760224
- row 3, implementer: modified 100644 fbf71d92853cc4c57b9c1d2230dae22f68760224 to 100644 db151eb63f74c3decf3b48a14148956f9c653a8b

### `src/domain/win32.ts`

- row 1, implementer: modified 100644 258bb92e13a266c936d041d506d20cfe4ed90d2d to 100644 517558584cfe683046bf82005b080688ed1bd079
- row 2, back-up: modified 100644 517558584cfe683046bf82005b080688ed1bd079 to 100644 258bb92e13a266c936d041d506d20cfe4ed90d2d
- row 3, implementer: modified 100644 258bb92e13a266c936d041d506d20cfe4ed90d2d to 100644 517558584cfe683046bf82005b080688ed1bd079

### `test/domain/win32-admission.test.ts`

- row 1, implementer: modified 100644 99549f49d414095dff1b2be2678e5e766b6d91a1 to 100644 6b92d963a570a5f107b605cf644af7e4c8636b94
- row 2, back-up: modified 100644 6b92d963a570a5f107b605cf644af7e4c8636b94 to 100644 99549f49d414095dff1b2be2678e5e766b6d91a1
- row 3, implementer: modified 100644 99549f49d414095dff1b2be2678e5e766b6d91a1 to 100644 6b92d963a570a5f107b605cf644af7e4c8636b94

### `test/domain/win32-name-oracle.ts`

- row 1, implementer: modified 100644 50b5455a81da7630d3fc22ecad9cc23b6ff5b81e to 100644 e6e472c946ed33bb9840821b543259da1e45bfd1
- row 2, back-up: modified 100644 e6e472c946ed33bb9840821b543259da1e45bfd1 to 100644 50b5455a81da7630d3fc22ecad9cc23b6ff5b81e
- row 3, implementer: modified 100644 50b5455a81da7630d3fc22ecad9cc23b6ff5b81e to 100644 e6e472c946ed33bb9840821b543259da1e45bfd1

### `test/domain/win32-share.test.ts`

- row 1, implementer: modified 100644 4fe120e0784efe5d6df354c174227c19e83a74a8 to 100644 9d91bb88bdcc8966a58581b554ae774c6ff95d2a
- row 2, back-up: modified 100644 9d91bb88bdcc8966a58581b554ae774c6ff95d2a to 100644 4fe120e0784efe5d6df354c174227c19e83a74a8
- row 3, implementer: modified 100644 4fe120e0784efe5d6df354c174227c19e83a74a8 to 100644 9d91bb88bdcc8966a58581b554ae774c6ff95d2a

### `test/facade/attack-answers.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 02072255c216d24668964d9407d2308f388ea8ff
- row 2, back-up: deleted 100644 02072255c216d24668964d9407d2308f388ea8ff to 000000 0000000000000000000000000000000000000000
- row 3, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 02072255c216d24668964d9407d2308f388ea8ff

### `test/facade/attack-cases.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 dfe3c6b616da49a06743f3676eab57100c1b5a12
- row 2, back-up: deleted 100644 dfe3c6b616da49a06743f3676eab57100c1b5a12 to 000000 0000000000000000000000000000000000000000
- row 3, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 dfe3c6b616da49a06743f3676eab57100c1b5a12

### `test/facade/attack-context.test.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 d49d7b11454b150ca986d4165704b5e416e598b9
- row 2, back-up: deleted 100644 d49d7b11454b150ca986d4165704b5e416e598b9 to 000000 0000000000000000000000000000000000000000
- row 3, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 d49d7b11454b150ca986d4165704b5e416e598b9
- row 4, correction 1: modified 100644 d49d7b11454b150ca986d4165704b5e416e598b9 to 100644 edadfb3693c5c7aed3547b808fe605b02bb7dcc8

### `test/facade/attack-families.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 8e9a5186ec8f406d6543b77b39ce05b9b6c8aea5
- row 2, back-up: deleted 100644 8e9a5186ec8f406d6543b77b39ce05b9b6c8aea5 to 000000 0000000000000000000000000000000000000000
- row 3, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 8e9a5186ec8f406d6543b77b39ce05b9b6c8aea5

### `test/facade/attack-names.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 5de5ec2c24a6bb2717a020ecefa8ec6d6a657e6d
- row 2, back-up: deleted 100644 5de5ec2c24a6bb2717a020ecefa8ec6d6a657e6d to 000000 0000000000000000000000000000000000000000
- row 3, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 5de5ec2c24a6bb2717a020ecefa8ec6d6a657e6d

### `test/facade/attack-posix-paths.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 a8ceff6ce49be53a498b172225b0a7897b8cc99c
- row 2, back-up: deleted 100644 a8ceff6ce49be53a498b172225b0a7897b8cc99c to 000000 0000000000000000000000000000000000000000
- row 3, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 a8ceff6ce49be53a498b172225b0a7897b8cc99c

### `test/facade/attack-readers.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 8f3c32e48968b349970d4d5eb3f574a98df937fc
- row 2, back-up: deleted 100644 8f3c32e48968b349970d4d5eb3f574a98df937fc to 000000 0000000000000000000000000000000000000000
- row 3, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 8f3c32e48968b349970d4d5eb3f574a98df937fc

### `test/facade/attack-reasons.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 a90f52198080ec76ad3ffc56049f57ddbded0dbb
- row 2, back-up: deleted 100644 a90f52198080ec76ad3ffc56049f57ddbded0dbb to 000000 0000000000000000000000000000000000000000
- row 3, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 a90f52198080ec76ad3ffc56049f57ddbded0dbb

### `test/facade/attack-shares.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 d047b7be9c48bd08328604b9cad63223bfcc82ca
- row 2, back-up: deleted 100644 d047b7be9c48bd08328604b9cad63223bfcc82ca to 000000 0000000000000000000000000000000000000000
- row 3, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 d047b7be9c48bd08328604b9cad63223bfcc82ca

### `test/facade/attack-text-names.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 3c5cf673272077f4e786bf284ce78a566e1261c4
- row 2, back-up: deleted 100644 3c5cf673272077f4e786bf284ce78a566e1261c4 to 000000 0000000000000000000000000000000000000000
- row 3, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 3c5cf673272077f4e786bf284ce78a566e1261c4

### `test/facade/attack-types.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 05e202be7fee81cac40fbbcd65206c5e856fa675
- row 2, back-up: deleted 100644 05e202be7fee81cac40fbbcd65206c5e856fa675 to 000000 0000000000000000000000000000000000000000
- row 3, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 05e202be7fee81cac40fbbcd65206c5e856fa675

### `test/facade/attack-url-paths.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 1a677d0d56247013537772dae3139b7340df60d6
- row 2, back-up: deleted 100644 1a677d0d56247013537772dae3139b7340df60d6 to 000000 0000000000000000000000000000000000000000
- row 3, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 1a677d0d56247013537772dae3139b7340df60d6

### `test/facade/attack-win32-paths.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 fe1be5650b95a35d3febe80154c9b84e880e049b
- row 2, back-up: deleted 100644 fe1be5650b95a35d3febe80154c9b84e880e049b to 000000 0000000000000000000000000000000000000000
- row 3, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 fe1be5650b95a35d3febe80154c9b84e880e049b

### `test/facade/attacks.test.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 33da45f7ef3b4847af6e8b45dc9b9735e384c5fc
- row 2, back-up: deleted 100644 33da45f7ef3b4847af6e8b45dc9b9735e384c5fc to 000000 0000000000000000000000000000000000000000
- row 3, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 33da45f7ef3b4847af6e8b45dc9b9735e384c5fc
- row 4, correction 1: modified 100644 33da45f7ef3b4847af6e8b45dc9b9735e384c5fc to 100644 ee3e470f0957a3b5bc3fad27c0734f3824c3c67f; answers my01aox8-3r0zgw:F3

### `test/facade/attacks.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 5ae39221cb2d79b989c05ef69424622840ae204c
- row 2, back-up: deleted 100644 5ae39221cb2d79b989c05ef69424622840ae204c to 000000 0000000000000000000000000000000000000000
- row 3, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 5ae39221cb2d79b989c05ef69424622840ae204c

### `test/format/win32-grammar.test.ts`

- row 1, implementer: modified 100644 59eb3c3f2e8e06ed060bec6a47ab899d7483be01 to 100644 cda8183b4546c2d9ac7c14ac3166352247e8408e
- row 2, back-up: modified 100644 cda8183b4546c2d9ac7c14ac3166352247e8408e to 100644 59eb3c3f2e8e06ed060bec6a47ab899d7483be01
- row 3, implementer: modified 100644 59eb3c3f2e8e06ed060bec6a47ab899d7483be01 to 100644 cda8183b4546c2d9ac7c14ac3166352247e8408e

### `tools/gates/cost-sample.fixtures.ts`

- row 4, correction 1: modified 100644 bb5e2b1cca50d6e7fbbafdcc49f2468c8b798517 to 100644 4481b4f24710ced876d55ebc7ed4fdca84e7f435; answers my01aox8-3r0zgw:F1

### `tools/gates/cost-sample.test.ts`

- row 4, correction 1: added 000000 0000000000000000000000000000000000000000 to 100644 8955a95d0802366c17083d85fead973424bb1094

#### Landing

- Commit: e259056e74dd5eae97714bf3406a4ca34eb233b1
- no path landed outside the session
