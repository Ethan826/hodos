# E03: growth tests that hold on Node 24, and names that start with letters

Status: a draft. The owner approved the new CPU limit on 2026-12-25, and no launch yet.

Proposed terms: one Codex review of this task, then at most four paid launches, of which one may be a correction. Each round is tested on
GitHub through a temporary branch, `probe/e03`. The owner approves each of these separately: closing the session, the landing, and a push of `main`.

`AGENTS.md` names skills that are not in this worktree. Load `readable-functional-code` (with its `typescript.md`), `test-first`,
`exact-and-total` and `decision-core-architecture`, and leave the rest to the coordinator. Read `AGENTS.md`, `docs/code-style.md` and
`docs/architecture.md` first.

No file in `src` changes.

## Two problems

**The growth tests leave too little room.** They run a workload at sizes 1, 2 and 4, and refuse more than about 3.5 times the CPU time for each doubling. Linear work gives
about 2 and quadratic work 4. On Node 24.13.0 the cost per name of `copying` jumps once near 16,384 names, from 11 to 16 ns, and is level on both sides. On GitHub, Node 24.0.0
gave 3.62 for the last doubling and failed the test, in run 51812492289. The code is linear.

**Made names never start with a letter.** `nameOf` in `test/facade/name-arbitrary.ts` builds valid names, but no name of two or more characters starts with a letter. So three
property tests never see `data`, or names close to a device name, such as `COM0`. The last review of E02 found this (my3a2y69-8totbp:F1).

## Start from the spike

Run `git apply docs/plans/2026-12-25-e03-growth-tests-spike.patch`. It has working code for the whole task. The whole check passes with it on macOS, on Node 26.6.0 and 24.0.0, with
1,793 tests. Read every line as a reviewer would, against `docs/code-style.md`, `readable-functional-code` and the table below. Correct what falls short, the
comments included. If you find nothing to change, say so in the handoff. That is a complete result.

## Rulings

1. (Owner, 2026-12-25) A growth test compares a size with one 16 times larger, and refuses more than 100 times the CPU time of one run.
2. (Coordinator) Peak memory may grow 9 times between the two sizes. The old limits allowed the same 9 times between sizes 1 and 4, so this is stricter.
3. (Coordinator) Each sample calibrates its own count of runs, and the tests compare the time of one run. The fastest of three samples counts, as before.
4. (Coordinator) Each workload starts at a quarter of its old size, so its largest size stays the same.
5. (Coordinator) The limits are in one place, `checkGrowth` in `cost-sample.fixtures.ts`. Three files had a copy each.
6. (Owner, 2026-12-25) A generator builds valid values. It does not filter random ones, because a filter retries without limit.

## What the coordinator measured

| Code | CPU time of one run at 16 times the size |
| --- | --- |
| The library: 38 workloads, on Node 24.0.0, 24.13.0 and 26.6.0, on macOS | 6 to 28 |
| The pattern for the end of a Windows name, without its lookbehind | 246 |
| Each directory copies its list for each name | 310 |
| The writer copies its list for each name | 596 |
| The reader copies its list for each name | 159 |

Two of these changes also ran past the time limit of a test. Peak memory grew at most 4.7 times. Nothing has been measured on GitHub's runners with this design yet.

## Promises to test

| Promise | How the test shows it | Change that makes it fail |
| --- | --- | --- |
| Quadratic work is refused in each kind of code | The cost tests. The coordinator repeats the four changes above | |
| The limits are exactly 100 and 9 | Imitated samples at each limit and just above it | A limit is changed |
| One or two slow samples of a size change nothing, and three do | Imitated samples | The mean, or the first sample, counts |
| The largest peak memory counts, even from a slow sample | Imitated samples | The memory of the fastest sample counts |
| Different counts of runs do not matter | Imitated samples with 7 runs and 2 | The total time counts |
| Every name that `nameOf` makes is valid | The three property tests, which refuse an invalid name | A letter may be followed by a letter |

## Rules

- Do not change `src`, `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`, `README.md`, `docs`, `.github`, `bun.lock` or `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries. Do not change a limit in ruling 1 or 2.
- No workload is removed. Install nothing, make no commit and use no network.
- You may run, as often as you like: `bun run check`, `node --test <files>`, `node_modules/.bin/tsc --noEmit -p <project>`,
  `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` and `git apply` of the spike.

## Done when

Your work is complete when you have read the spike and corrected what falls short, every promise has a test, `bun run check` passes with at least 1,793 tests and none
skipped, and the handoff is written. Do not make the slow changes in the table: the coordinator makes them.

The handoff is your final message. It lists what you changed from the spike and why, and each command with its exit code. Work left to the coordinator goes under the
heading "For the coordinator", and is no reason to write "Work incomplete".

## For the coordinator

- Test each round on GitHub with the job on Node 24.0.0 beside it. Report the growth of every workload on every runner before landing, and stop if one is above 60.
- Land that job with this task, and the sentences on it in the README and `docs/architecture.md`.
- Correct the sentences on doubling sizes in the audits (`docs/p03-audit.md`, `docs/p04-audit.md`, `docs/p05-audit.md`) with a dated note.
