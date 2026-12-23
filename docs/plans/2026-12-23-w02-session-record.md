# W02 session record

Task: [W02](2026-12-23-w02-real-windows-task.md), with [the trial's results](2026-12-23-w02-trial-results.md).
Issues 3 to 6 of the repository, and with them the epic, issue 1. Landed as eb0ef45 on
2026-12-23, with the owner's OK to close, land and push.

| Step | Client | Result |
| --- | --- | --- |
| Task review my0co2mv-jsijno | Codex | Nine findings, all settled in the task |
| Implement my0csk02-p02ny1, launch 1 | Codex | The test of real Windows, its job, the document and the README |
| Review my0drbaq-l66zt1, launch 2 | Claude, $0.66 | Three major findings, which ruling R10 had asked for, and two minor. All corrected |
| Correction 1 my0duaau-4jg3p7, launch 3 | Codex | The errors for a long name, the document, the README and the cleanup |
| Review my0e93p5-dbh04u, launch 4 | Claude, $0.74 | Two minor findings. Both corrected |
| Correction 2 my0ec1lx-eoakmz, launch 5 | Codex | Two comments and two documents |
| Review my0emfbh-ouep4v, launch 6 | Claude, $0.73 | No findings |

Six launches of at most six, and both corrections. `src` did not change.

## Results

- 405 of the 406 names that Hodos accepts are made exactly as asked on Windows Server 2025
  and Windows 11 on ARM, as files and as directories, by .NET and by Node. The other one has
  300 characters. No rule of Hodos had to change.
- `bun run check:windows` tests this on both systems, for every pull request and push to
  `main`. On the last tree it passed 2,984 tests on each, in GitHub run 51393037377. `bun run
  check` passed there with 859 tests on each of its four runners, and on macOS.
- In the same run 20 mutants, one for each job, each failed an assertion. Seven more that need
  no Windows did so on macOS.
- [windows-names.md](../windows-names.md) says what Windows does with each refused name.

## What the checks and reviews missed, and why

- The implementer guessed the errors for the name of 300 characters. The trial had recorded
  them, in a row that the coordinator left out of the results. The first run on Windows found it.
- The document had doubled backslashes, which no gate looks for. The coordinator found them by
  reading.
- The first review said that Node cannot remove names with half of a surrogate pair, and the
  coordinator repeated it in ruling R11 without trying it. A mutant showed that Node does
  remove them. R12 corrects it, and the second review found the comment that still said so.

## Limits

- `:$i30:$bitmap` is not run, because Windows without the correction of 2021 could mark a disk
  as damaged. The trial ran it on GitHub's machines, which refused it.
- Not tested: other file systems, Explorer, cmd, older versions, other servers, and a device name
  without a folder before it.
- The reviews could read files and could not run the tests.

## Account

### Account of session my0cshsa-8m931g

- Session: my0cshsa-8m931g, closed
- Base: 0cbc2d2b2a58313e1f60191e6f345f1451f2aaed
- Final tree: 5c6f22082a9ecfa1e1f94fd45eaffa900dd06207
- Self-check: passed
- Complete: yes
- Not covered: ignored and excluded files are never in a kept tree
- Not covered: anything outside the snapshots is not covered
- Not covered: a case-only rename on a case-insensitive file system may not reach the tree

#### Rows

1. implementer, at 1211 (op my0csk02-p02ny1): f9c850d13880e46a7f960c5e51f7ab49b07b860f to 779ddda0d6ec783c9b90086ef9c72a8e9d317ae9, 13 paths
2. correction 1, at 1249 (op my0duaau-4jg3p7): 779ddda0d6ec783c9b90086ef9c72a8e9d317ae9 to be61cc34652feaf44e79110d122416b7bb2f3760, 6 paths
3. correction 2, at 1286 (op my0ec1lx-eoakmz): be61cc34652feaf44e79110d122416b7bb2f3760 to 5c6f22082a9ecfa1e1f94fd45eaffa900dd06207, 4 paths

#### Justification

- row 1, implementer: task `/Users/ethan/Desktop/projects/hodos-state/my0cshsa-8m931g.task.md`, digest 26699afdfba9f0c30acd91a3124b9a12f6ba2d76038542ab63128a4c301e8972
- row 1, implementer: prior work present at open: none
- row 2, correction 1: corrects review my0drbaq-l66zt1
- row 2, correction 1: findings copy `/Users/ethan/Desktop/projects/hodos-state/my0cshsa-8m931g.my0drbaq-l66zt1.04b4f543187c6e11905859a689102ebd5f2b92e39cdfd612c316fdc2f0bbe910.findings.md`
- row 2, correction 1: finding my0drbaq-l66zt1:F1 (major), path `tools/gates/windows-observations.fixtures.ts`: answered by correction 1; not overruled; no settlement recorded
- row 2, correction 1: finding my0drbaq-l66zt1:F2 (major), path `docs/windows-names.md`: answered by correction 1; not overruled; no settlement recorded
- row 2, correction 1: finding my0drbaq-l66zt1:F3 (major), path `docs/windows-names.md`: answered by correction 1; not overruled; no settlement recorded
- row 2, correction 1: finding my0drbaq-l66zt1:F4 (minor), path `tools/gates/real-windows.ps1`: answered by correction 1; not overruled; no settlement recorded
- row 2, correction 1: finding my0drbaq-l66zt1:F5 (minor), path `README.md`: answered by correction 1; not overruled; no settlement recorded
- row 2, correction 1: owner's notes:

```
Coordinator: correct all five. R10 holds the requirements of F1 to F3, and R11 settles F4.

- F2: read the file after you write it, and check that no code span holds a doubled backslash except where the path itself starts with two, as `\\localhost\C$` and `\\?\` do.
- F5: name `bun run check:windows` in the README, the two systems it runs on, and when it runs. Keep the paragraph short, because a new README is being written for the public API.
- F3: the run that shows the repeatable check with the right values is 51388557388, job "none", on windows-2025. Both runners agreed on every other case in run 51387324277. The next run, after this correction, covers both, and the coordinator records it in the session record, not in the document.
- Change nothing else. Do not change src, A01's table, or a gate.

Your work is complete when `bun run check` passes on macOS and the handoff is written. The runs on GitHub and the mutants are the coordinator's. List them under the heading "For the coordinator". Do not write the words "Work incomplete" anywhere in the final message unless you stopped before your own work was done. Create no handoff file in the repository.
```

- row 3, correction 2: corrects review my0e93p5-dbh04u
- row 3, correction 2: findings copy `/Users/ethan/Desktop/projects/hodos-state/my0cshsa-8m931g.my0e93p5-dbh04u.8db88ab15c50d4523d11b970e2607dab7c0eda7547776c78835ab107815e7d1d.findings.md`
- row 3, correction 2: finding my0e93p5-dbh04u:F1 (minor), path `tools/gates/real-windows.fixtures.ts`: answered by correction 2; not overruled; no settlement recorded
- row 3, correction 2: finding my0e93p5-dbh04u:F2 (minor), path `docs/windows-names.md`: answered by correction 2; not overruled; no settlement recorded
- row 3, correction 2: owner's notes:

```
Coordinator: correct both, and nothing else.

- F1: the comment in tools/gates/remove-windows-root.ps1 gives the same reason ("name entries whose lone surrogate units Node's listing replaces"). Correct it there too. Change comments only in these two files.
- F2: in docs/windows-names.md, let run 51390552215 stand as the result of the repeatable check: both runners passed all 2,984 tests on 2026-12-23, with the versions already named. The history of the two earlier runs is for the session record and can go from the document, except the fact about lone surrogates and the four errors for the 300-character name. In the README, replace the sentence about the two earlier runs with one short sentence that both systems pass.

Your work is complete when `bun run check` passes on macOS and the handoff is written. The runs on GitHub and the mutants are the coordinator's. List them under the heading "For the coordinator". Do not write the words "Work incomplete" anywhere in the final message unless you stopped before your own work was done. Create no handoff file in the repository.
```


#### Paths

### `.github/workflows/check.yml`

- row 1, implementer: modified 100644 d832f79fb18405b90bfcaa257dca88b8336def81 to 100644 b228247a41ce9ae354ec2537fba4f421801dd2f2

### `README.md`

- row 1, implementer: modified 100644 d01f201590ac3721a857d15d46881649b95c9ac4 to 100644 19b0fb9aeaeeda84603ad038a36130bb05b0c9c2
- row 2, correction 1: modified 100644 19b0fb9aeaeeda84603ad038a36130bb05b0c9c2 to 100644 c3f91d453b3e93e27de31403e0f8a3d0fdf1bff9; answers my0drbaq-l66zt1:F5
- row 3, correction 2: modified 100644 c3f91d453b3e93e27de31403e0f8a3d0fdf1bff9 to 100644 ff1bb2357916e24b4e0f59854f7c9bd845c0ee7d

### `docs/windows-names.md`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 448d8f8d1ada2f76fda3e4959ade12a71c9270f7
- row 2, correction 1: modified 100644 448d8f8d1ada2f76fda3e4959ade12a71c9270f7 to 100644 2096531e0b369ca4ea5b57210a0568f88b5dfa35; answers my0drbaq-l66zt1:F2, my0drbaq-l66zt1:F3
- row 3, correction 2: modified 100644 2096531e0b369ca4ea5b57210a0568f88b5dfa35 to 100644 b6fbdfc65470b211f68c4c23b3f99c9c1a3991bd; answers my0e93p5-dbh04u:F2

### `package.json`

- row 1, implementer: modified 100644 4494311696846f60a1a6788f2dcd1aa4c5bcac22 to 100644 91f5de2bc57d0b2c79214a255a72caebe87129b7

### `tools/gates/real-windows.fixtures.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 82db6b0e29a860b33c6c5e20eb24b95140938d21
- row 2, correction 1: modified 100644 82db6b0e29a860b33c6c5e20eb24b95140938d21 to 100644 06ba1741a0d43f54a6cc33d748af2f9a61654ca7
- row 3, correction 2: modified 100644 06ba1741a0d43f54a6cc33d748af2f9a61654ca7 to 100644 509f031f43f9500c7cc049c6d4c8ecc7a57ceb8e; answers my0e93p5-dbh04u:F1

### `tools/gates/real-windows.ps1`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 06252df2e7484d1f7e51080be328cc2a660bc691
- row 2, correction 1: modified 100644 06252df2e7484d1f7e51080be328cc2a660bc691 to 100644 f95984fdde7e8971908f941ad3ead654a17612e6; answers my0drbaq-l66zt1:F4

### `tools/gates/real-windows.test.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 802ca200015a73eeb6f5c93134c8e9ca7089d10e

### `tools/gates/remove-windows-root.ps1`

- row 2, correction 1: added 000000 0000000000000000000000000000000000000000 to 100644 f1d20dde7b454eafcce5fe34d69774d2d85d4fb1
- row 3, correction 2: modified 100644 f1d20dde7b454eafcce5fe34d69774d2d85d4fb1 to 100644 101465b789443931183d842f7083dc16edd2a38d

### `tools/gates/windows-cases.fixtures.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 b8a52d82d8df53527e2964f9715d6090ed2786e8

### `tools/gates/windows-node.fixtures.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 8c774d1c5f2c643328bcf2741d31b0123d97f4f4

### `tools/gates/windows-observations.fixtures.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 8f7a04f215af8243cdd163735b67e1f69830ec34
- row 2, correction 1: modified 100644 8f7a04f215af8243cdd163735b67e1f69830ec34 to 100644 438a2f3a6545bc99d75f3fd90b39e2af0f985627; answers my0drbaq-l66zt1:F1

### `tools/gates/windows-refusals.fixtures.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 995c479d6b1b71679a7723527e0f8d57120ab0ae

### `tools/gates/windows-rendered.fixtures.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 c50fccc292fd05e77c57ce3b76eeee1388205940

### `tools/gates/windows-trial-listings.fixtures.ts`

- row 1, implementer: added 000000 0000000000000000000000000000000000000000 to 100644 2e6a3e40496d4324c17437a9e2449274af9a342a

#### Landing

- Commit: eb0ef454f03eced817f401701b985ddf5b7359f1
- no path landed outside the session
