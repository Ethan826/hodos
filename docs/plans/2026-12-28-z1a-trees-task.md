# Z1a: trees with names

The first of eight sessions for the entry `hodos-path/zipper`. A zipper is one place in a tree in memory, together with all of the rest of the tree. It moves by name, as a path does, and it can be edited there. Nothing here reads a disk.

This session makes the trees in `src/domain`: what a tree is, what it asks of its names, how its list of entries changes, and `unfold`. Z1b adds the zipper. Nothing here is exported to users. Z2 adds the public functions for trees of files, and Z3 those for trees of routes.

Read `AGENTS.md`, `docs/code-style.md`, and `docs/architecture.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total`, and `decision-core-architecture`. `AGENTS.md` lists other skills, which are not in this worktree. The coordinator follows those.

## Start from the spike

Run `git apply docs/plans/2026-12-28-z1a-trees-spike.patch`. It has all the code and tests of this session, in 19 files:

| File in `src/domain` | Content |
| --- | --- |
| `tree.ts` | A tree: a value, and entries in order, each with a name and a tree. An index finds an entry by its name |
| `tree-name.ts` | What a tree asks of its names, for each target |
| `tree-edits.ts` | A tree with one entry set, added, or taken out |
| `invalid-zipper.ts` | The failures of trees and zippers |
| `unfold.ts` | Effect's `Array.unfold`, without a loop and without deep recursion |
| `holes.ts` | `itemAt`, which was inside another function, is exported now |
| `name-kind.ts` | `notAName` is exported now |

The tests are listed below. Their helpers are `small-trees.ts`, `shared-keys.ts`, and `zipper-oracle.ts` in `test/domain`, and `cost-work.fixtures.ts` and `tree-cost.fixtures.ts` in `tools/gates`.

Read every line as a strict reviewer would, against `docs/code-style.md`, the four skills, and the rulings, and correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is. Keep the names and types of the exported functions, because the later sessions use them. If one has to change, say why in the handoff.

## What has to hold

1. A tree has the value, the names, and the order that it was made with. "Equal" for trees means these three. The index and the size follow from them, so a tree that was changed is also deeply equal to the same tree made at once by `makeTree`.
2. No two entries of a folder have the same key. `makeTree` refuses such a list. `makeChecked`, `refill`, and the functions of `tree-edits.ts` do not check, because their callers have.
3. The index gives the position of each entry, and nothing for another name, after any function.
4. `unfold` gives the list of Effect's `Array.unfold` for every list of fewer than 2 ** 32 items.

Points 3 and 4 are proved for a model in Lean, and the proofs come into the repository in Z7. They are no work of this session.

## Input domain

A caller inside `src` passes values of the declared types. The checks of unknown values are in Z2.

| Case | What happens |
| --- | --- |
| Any valid name, such as `__proto__`, `constructor`, or `1` | It is a name like any other |
| Names that differ in case or in Unicode form, for each target | They are different names (ruling 8) |
| A value that is `undefined`, `null`, or a list | It is kept as it is |
| A tree 100,000 levels deep, or a folder with 100,000 entries | Every function works. None fills the stack |
| A list in which a key comes twice | `makeTree` fails for the first entry whose key comes again |

Outside the domain: a list with holes, a list that a program changes through a type assertion, an index that is not one of the folder given to `setEntry` or `dropEntry`, and an exception from the function given to `unfold`, which reaches the caller.

## Rulings

All are settled. The numbers after "Owner" are those of the owner's list of decisions, which is not in this worktree.

1. (Owner, 183) Hodos does not say which entries are files and which are folders. The value can.
2. (Owner, 191) An entry has at most one parameter just below it. `SecondParameter` names both.
3. (Owner, 196) The zipper is in Z1b. So nearly every export here has no caller in `src` yet. This is no finding.
4. (Coordinator) The word `"route"` and `ClashOf` are for the trees of routes in Z3. `tree-keys.test.ts` tests a key that two names share, with names of its own. This is no finding.
5. (Coordinator) Two names can have one key and still differ. `positionOf` finds only the very name. `positionOfKey` finds the entry that is in the way of an edit.
6. (Coordinator) `makeTree` and `makeChecked` freeze the list of entries that they get. The public functions of Z2 copy the list of a caller first.
7. (Coordinator) `cost-work.fixtures.ts` has code that `route-cost`, `posix-cost`, `win32-cost`, and `url-cost` each have too. Those four stay as they are in this session, and move to it in a later change. This is no finding.
8. (Owner, 198) Names of a Windows tree that differ only in letter case are two names, as `equals` treats them in the released library. Most Windows folders would refuse the second one, and some would not.
9. (Coordinator) `docs`, `README.md`, and `CHANGELOG.md` follow in Z7.

## Claims about speed

Each is in a doc comment, and `tools/gates/tree-cost.test.ts` measures it. If you add or change such a claim, name its test in the handoff.

| Claim | Workload |
| --- | --- |
| `positionOfKey` takes the same time however many entries there are | `positionOf`, which calls it |
| `unfold` grows as n log n | `unfold` |
| `setValue` counts and copies nothing else, so it takes the same time in a folder of any size | `setValue` |

The workload `makeTree` backs no comment. It stops a change that makes the time grow like a square.

## Tests to turn green

The patch has them. If an assertion is too weak, you may make it stricter: name the fault that it lets through, show that the stricter test fails with that fault, and list it in the handoff. Never make an assertion looser.

`zipper-oracle.ts` shares no code with `src`: its tree is a list of full paths. The search looks at every tree with at most five entries and three names, 655 trees.

| File | Must fail for |
| --- | --- |
| `test/domain/tree.test.ts` | A wrong index or size, a change of entries that does something else than it says, a name twice in a folder, two names taken for one, a value that is not kept, a tree taken for one of another target, or a part that can be changed |
| `test/domain/tree-keys.test.ts` | Two names with one key in one folder, or a failure that names the wrong ones |
| `tools/gates/tree-types.test.ts` | A type that takes a tree of one target for one of another, or refuses a tree of numbers where numbers or texts are accepted |
| `test/domain/zipper-premises.test.ts` | A JavaScript engine that behaves in another way than the code needs |
| `test/facade/unfold.test.ts` | A list that differs from Effect's, a step too many, too few doublings, or a full stack |
| `tools/gates/shown-trees.test.ts` | Another text from `console.log` |
| `tools/gates/tree-cost.test.ts` | A call whose time grows too fast. GitHub runs it |

## Rules

- Change only the files of the patch. A new test goes into one of its test files. No other existing file may change.
- No casts, non-null assertions, suppression comments, skipped tests, or new allowlist entries.
- Do not commit, do not use the network, and do not install anything.
- Do not run the speed tests (`tools/gates/*-cost.test.ts`), `bun run check`, which includes them, or `bun run check:windows`. GitHub runs them.
- You may run these as often as you like:
  - `git apply` of the spike, and `node --test <files>`
  - `node tools/gates/tree-cost.fixtures.ts <workload> 10 1`, which tries a workload once at a tiny size
  - `node_modules/.bin/tsc --noEmit -p <project>`, where the project is `.`, `test`, or `tools/gates`
  - `node_modules/.bin/prettier --check .`, and `node_modules/.bin/prettier --write <files>`
  - `node tools/gates/check-<name>.ts`, where the name is `vendor`, `layers`, `lint`, `gate-lint`, or `recursion`
  - `bun run prose`, and `bun run baseline`
- All tests but the speed tests: `node --import ./tools/gates/property-seed.ts --test $(find tools/gates -name '*.test.ts' ! -name '*-cost.test.ts') "test/**/*.test.ts"`. Run nothing else at the same time.
- Before you give `node --test` a pattern, check that it matches a file. Without a file, Node runs every test, the speed tests included.
- If you correct behavior, add a test and watch it fail before the correction. Apart from that, make no deliberate defects. The coordinator plants them after your work.
- On macOS, `tools/gates/disk-names.test.ts` fails in your sandbox with `EPERM` for the name with U+0378. This is expected. Report it in one line, and do not change the test.

## Done when

Your work is complete when every test above but the speed tests passes, the commands above exit 0 with no test skipped, apart from the disk test that the rules name, and the handoff is written. If a command is denied, quote the denial in the handoff and do not get the same result another way. Then finish the work that does not need that command.

The handoff is your final message. It lists what you changed in the patch and why, every file that you read in full, every changed file that you did not read in full, and each command with its exit code. Work left to the coordinator goes under the heading "For the coordinator", and so does a question that this task leaves open, with what the code does now. Neither is a reason to write "Work incomplete", and neither is the disk test. Write those words only if you stopped early.

## For the review of the finished work

Open every path under "Changed paths" of your brief and read it in full, the tests included. In your reply, list each changed path that you did not read in full, or say that there is none. If there is one, write the line `Review incomplete: <reason>`, as the last part of your brief describes.

## For the coordinator alone

- After each review, run `coverage.py` on its log and compare the result with the reviewer's own list. This session has 1,332 added lines.
- After each launch that changes files: read the whole difference, plant the 37 defects of `defects-z1a.json`, all caught in the spike, and run a round on GitHub, on the branch `probe/z1a`.
- The commit stays local until Z1b is done. The two land in one pull request.

## Task review

Claude reviewed the first version of this task and its spike on 2026-12-28 (my83psjk-pwg74x), with 13 findings. The coordinator checked each.

| Finding | Answer |
| --- | --- |
| F1, no test needs all 32 doublings | A test compares them with the longest list of JavaScript |
| F2, no test for names that differ in case or Unicode form | Added |
| F3, `a` and `A` in a Windows tree | The owner decided: two names. Ruling 8 |
| F4, no test compares a changed tree with one made at once | Added, and point 1 says what equal means |
| F5, `setValue` claims to copy nothing else | In the table of claims, with a speed test |
| F6, only `makeTree` is checked for parts that can change | Each function that changes a tree is checked now |
| F7, no test for `undefined`, `null`, or a list as a value | Added |
| F8, no command runs the new speed fixtures | One is allowed now, at a tiny size. The pattern for speed tests no longer leaves out two unit tests |
| F9, four older fixtures have the same code | Ruling 7. They move in a later change |
| F10, the comment on `RepeatedName` speaks only of names | It speaks of keys too |
| F11, no test of the type of a tree | `tree-types.test.ts` |
| F12, two premises that this session does not need | Moved to the sessions that need them |
| F13, the speed fixture builds all searched trees | They are built only when a search asks for them |
