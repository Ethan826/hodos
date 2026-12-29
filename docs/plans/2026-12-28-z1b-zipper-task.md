# Z1b: the zipper that moves and edits in a tree

The second of eight sessions for the entry `hodos-path/zipper`. A zipper is one place in a tree in memory, together with all of the rest of the tree. It moves by name, as a path does, and it can be edited there. Nothing here reads a disk.

The trees came in Z1a, and they are in the base. This session adds the zipper in `src/domain`, with its moves and edits. It exports nothing to users. Z2 adds the public functions for trees of files, and Z3 those for trees of routes.

Read `AGENTS.md`, `docs/code-style.md`, and `docs/architecture.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total`, and `decision-core-architecture`. `AGENTS.md` lists other skills, which are not in this worktree. The coordinator follows those.

## Start from the spike

Run `git apply docs/plans/2026-12-28-z1b-zipper-spike.patch`. It has all the code and tests of this session, in 17 files:

| File in `src/domain` | Content                                                   |
| -------------------- | --------------------------------------------------------- |
| `zipper.ts`          | The zipper and its moves                                  |
| `zipper-edits.ts`    | `edit`, `insert`, `remove`, and `rename`                  |
| `list.ts`            | `last`, as in Effect                                      |
| `option.ts`          | `getOrElse`, as in Effect                                 |
| `tree-fault.ts`      | `faultAt`, which was in `tree.ts` and grew too long there |
| `tree.ts`            | Uses both                                                 |

The tests are listed below. Their helpers are `small-zippers.ts` in `test/domain`, and `zipper-moves-cost.fixtures.ts` in `tools/gates`.

Read every line as a strict reviewer would, against `docs/code-style.md`, the four skills, and the rulings, and correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is. Keep the names and types of the exported functions, because the later sessions use them. If one has to change, say why in the handoff.

## What has to hold

"Equal" for trees means the same names, order, and values. For zippers it means that no function can tell them apart. It does not mean `deepEqual`: after an edit, a zipper still holds the old folder above it until `up`.

| Id  | Fact                                                                                                      |
| --- | --------------------------------------------------------------------------------------------------------- |
| H1  | `up` after a `down` that succeeds is equal to the start                                                   |
| H2  | `down` by the name that an `up` left is equal to the start                                                |
| H3  | `up` and `down` do not change `root`                                                                      |
| H4  | `segments` gives the names from the top to the focus, and `placesOf` the places from the focus to the top |
| H5  | `follow` of no names stays                                                                                |
| H6  | `follow` of several names is one `down` after another, and a missing name gives `None`                    |
| H7  | `edit`, `insert`, and `replace` change only the focus                                                     |
| H8  | `remove` and `rename` change only the entry of the focus in the folder above                              |
| H9  | An edit that would give two entries one key fails                                                         |
| H10 | After every edit, the index of names and the size are right                                               |
| H11 | `top` and `root` have every edit                                                                          |
| H12 | `children` and `enter` go to the entries below, in order                                                  |
| H13 | `getOrElse` is Effect's `Option.getOrElse`                                                                |
| H14 | `last` is Effect's `Array.last`                                                                           |

These are proved for a model in Lean, and the proofs come into the repository in Z7. They are no work of this session.

## Input domain

A caller inside `src` passes values of the declared types. The checks of unknown values are in Z2.

| Id  | Case                                                       | What happens                                             |
| --- | ---------------------------------------------------------- | -------------------------------------------------------- |
| I1  | Any valid name, such as `__proto__`, `constructor`, or `1` | It is a name like any other                              |
| I2  | A tree 200,000 levels deep                                 | Every function works, and none fills the stack           |
| I3  | A folder with 200,000 entries                              | The same                                                 |
| I4  | `up` at the top                                            | `None`                                                   |
| I5  | `remove` at the top                                        | `NoParent`                                               |
| I6  | `rename` at the top                                        | `NoParent`                                               |
| I7  | An index that the folder does not have, for `enter`        | `None`                                                   |
| I8  | A name that has the key of another entry                   | `down` does not find it, `insert` and `rename` refuse it |
| I9  | `rename` to the name that the entry has                    | It succeeds                                              |

Outside the domain: a list with holes, a value or a list that a program changes through a type assertion, and an exception from the function given to `edit`, which reaches the caller.

## Rulings

All are settled. The numbers after "Owner" are those of the owner's list of decisions, which is not in this worktree.

1. (Owner, 183) Hodos does not say which entries are files and which are folders. The value can.
2. (Owner, 191) An entry has at most one parameter just below it. `SecondParameter` names both.
3. (Coordinator) Some exports have no caller in `src` until a later session: `atTop`, `isAnyZipper`, `extract`, `enter`, `children`, `down`, `placesOf`, `insert`, and `rename`. This is no finding.
4. (Owner, 198) Names that differ only in letter case are two names, on Windows too.
5. (Coordinator) The type key `way`, and `RouteZipper` in its comment, are for the trees of routes in Z3. `zipper-keys.test.ts` tests a key that two names share, with names of its own. This is no finding.
6. (Coordinator) Two names can have one key and still differ. `positionOf` finds only the very name. `positionOfKey` finds the entry that is in the way of an edit.
7. (Coordinator) `up` gives the very zipper from which `down` started if the focus has the very same tree and the very same name. An edit that made another tree or got another name gives a new zipper, even if the values and texts are the same.
8. (Coordinator) `insert` puts the entry last. `rename` keeps its position.
9. (Coordinator) `setName` does not check whether the name is free. Its only caller, `rename`, has.
10. (Coordinator) The coordinator opened the link to Huet's article on 2026-12-28. It leads to the article in the Journal of Functional Programming.
11. (Coordinator) `docs`, `README.md`, and `CHANGELOG.md` follow in Z7.

## Claims about speed

Each is in a doc comment, and `tools/gates/zipper-moves-cost.test.ts` measures it. If you add or change such a claim, name its test in the handoff.

| Claim                                                                                    | Workload      |
| ---------------------------------------------------------------------------------------- | ------------- |
| `edit` takes the same time however many entries there are                                | `edit`        |
| Several edits in one place cost one copy of the folder, because only `up` copies it      | `editBelow`   |
| `up` right after `down` gives the zipper from which `down` started, so it copies nothing | `upUnchanged` |

The other workloads (`down`, `follow`, `segments`, `root`) back no comment. They stop a change that makes the time grow too fast.

## Tests to turn green

The patch has them. If an assertion is too weak, you may make it stricter: name the fault that it lets through, show that the stricter test fails with that fault, and list it in the handoff. Never make an assertion looser.

`zipper-oracle.ts` shares no code with `src`: its tree is a list of full paths. The searches look at every tree with at most five entries and three names, 655 trees, with the focus at each entry, before and after an edit.

| Id  | File                                     | Must fail for                                                                    |
| --- | ---------------------------------------- | -------------------------------------------------------------------------------- |
| T1  | `test/domain/zipper-moves.test.ts`       | A move that goes elsewhere than the oracle                                       |
| T2  | `test/domain/zipper-moves.test.ts`       | A part of a zipper that can be changed                                           |
| T3  | `test/domain/zipper-moves.test.ts`       | An `up` that makes a new zipper although nothing changed (ruling 7)              |
| T4  | `test/domain/zipper-edits.test.ts`       | An edit that differs from the oracle                                             |
| T5  | `test/domain/zipper-keys.test.ts`        | A failure that names the wrong parameters                                        |
| T6  | `test/domain/zipper-large.test.ts`       | A function that calls itself for each level, or passes each entry as an argument |
| T7  | `tools/gates/shown-zippers.test.ts`      | Another text from `console.log`                                                  |
| T8  | `test/domain/zipper-moves.test.ts`       | A move that loses an edit                                                        |
| T9  | `test/domain/zipper-edits.test.ts`       | An edit that is refused with another failure                                     |
| T10 | `tools/gates/zipper-moves-cost.test.ts`  | A call whose time grows too fast. GitHub runs it                                 |
| T11 | `test/facade/effect-get-or-else.test.ts` | A fallback that runs for a value that is there                                   |

## Rules

- Change only the files of the patch. A new test goes into one of its test files. No other existing file may change.
- No casts, non-null assertions, suppression comments, skipped tests, or new allowlist entries.
- Do not commit, do not use the network, and do not install anything.
- Do not run the speed tests (`tools/gates/*-cost.test.ts`), `bun run check`, which includes them, or `bun run check:windows`. GitHub runs them.
- You may run these as often as you like:
  - `git apply` of the spike, and `node --test <files>`
  - `node tools/gates/zipper-moves-cost.fixtures.ts <workload> 10 1`, which tries a workload once at a tiny size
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

- After each review, run `coverage-by-file.py` on its log and compare the result with the reviewer's own list. This session has 1,127 added lines.
- After each launch that changes files: read the whole difference, plant the 40 defects of `defects-z1b.json`, all caught in the spike, try the code of Z2 on the result, and run a round on GitHub, on the branch `probe/z1b`.
- Z1a and Z1b land in one pull request after this session.

## Task review

Claude reviewed the first version of this task and its spike on 2026-12-28 (my86vez2-lfhq9w), with 11 findings. The coordinator checked each.

| Finding                                                   | Answer                                                                           |
| --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| F1, `getOrElse` of Effect is written by hand              | Added to `option.ts`, and used in all three places                               |
| F2, nothing measures that several edits cost one copy     | The workload `editBelow`                                                         |
| F3, ruling 7 says more than the code does                 | The ruling and the comment on `up` say when it is a new zipper                   |
| F4, only one zipper is checked for parts that can change  | Every small subject, and the results of `edit`, `up`, and `remove`               |
| F5, the index is not checked after `edit` and `remove`    | It is checked after every edit of every subject                                  |
| F6, `last` differs from Effect for `undefined` and `null` | It is the same now, and a test compares them                                     |
| F7, `moveTo` and `within` accept any place                | `within` is private. `setName` replaces `moveTo` and takes only a name. Ruling 9 |
| F8, `enter` is tried only just behind the end             | Also with -1, 0.5, and `NaN`                                                     |
| F9, the large tests leave out some functions              | Added                                                                            |
| F10, the implementer cannot open the link                 | Ruling 10                                                                        |
| F11, the review could not run the patch                   | The coordinator applied it, and ran all gates and tests on it                    |
