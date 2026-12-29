# Z2: the checks of trees and zippers, and trees of routes

The third of eight sessions for the entry `hodos-path/zipper`. The trees (Z1a) and the zipper (Z1b) are in the base. They trust their callers. This session adds what stands between them and a program: the checks of values that a program passes, the names of routes, and the failures that the public functions will report. It exports nothing to users. Z3 adds the public functions.

Read `AGENTS.md`, `docs/code-style.md`, and `docs/architecture.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total`, and `decision-core-architecture`. `AGENTS.md` lists other skills, which are not in this worktree. The coordinator follows those.

## Start from the spike

Run `git apply docs/plans/2026-12-28-z2-checks-spike.patch`. It has all the code and tests of this session:

| File in `src`                                                       | Content                                                                                        |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `domain/zipper-kind.ts`                                             | Whether a value is a zipper, a tree, a target, a function, an applicative, or a limit of calls |
| `domain/route-tree-name.ts`                                         | The pieces of a route as the names of a tree                                                   |
| `domain/route.ts`                                                   | `routeOfPieces`, which makes a route from pieces that were checked before                      |
| `domain/path-kind.ts`                                               | `notAPath` is exported now                                                                     |
| `features/checked-trees.ts`                                         | Makes a tree from the list that a program wrote                                                |
| `features/checked-zippers.ts`                                       | Each move and edit, after a check of its arguments                                             |
| `features/route-of-zipper.ts`                                       | The route from the top to the focus                                                            |
| `format/coded-zipper-failure.ts`, `format/public-zipper-failure.ts` | The public form of each failure, with a `code`                                                 |

The tests are listed below. `test/domain/untyped.ts` has the helper `untyped`, which was in `test/format/returns.ts`. That file exports it still.

Read every line as a strict reviewer would, against `docs/code-style.md`, the four skills, and the rulings, and correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is. Keep the names and types of the exported functions, because the later sessions use them. If one has to change, say why in the handoff.

## What has to hold

| Id  | Fact                                                                                         |
| --- | -------------------------------------------------------------------------------------------- |
| H1  | `goDown` gives what `down` gives                                                             |
| H2  | `goUp` gives what `up` gives                                                                 |
| H3  | `goAlong` gives what `follow` gives for the names of the path                                |
| H4  | `replaceFocus` gives what `replace` gives                                                    |
| H5  | `editFocus` gives what `edit` gives                                                          |
| H6  | `insertEntry` gives what `insert` gives                                                      |
| H7  | `removeFocus` gives what `remove` gives                                                      |
| H8  | `renameFocus` gives what `rename` gives                                                      |
| H9  | A tree has the order of the list                                                             |
| H10 | The list of the caller is not frozen                                                         |
| H11 | A later change of that list does not change the tree                                         |
| H12 | The first wrong item of a list is reported, with its index                                   |
| H13 | A wrong item is reported before a name that comes again                                      |
| H14 | The zipper is checked before the other arguments                                             |
| H15 | The name is checked before the tree                                                          |
| H16 | In a tree of routes, the fixed name `id` and a parameter `id` are two names                  |
| H17 | A parameter is not found by another name with the same conversion                            |
| H18 | A parameter is not found by the same name with another conversion, even one that works alike |
| H19 | A second parameter is refused with both names, the one that is there first                   |
| H20 | `routeAt` gives the names from the top to the focus                                          |
| H21 | The route of `routeAt` has no query, and no slash at the end                                 |
| H22 | `routeAt` fails if a parameter name comes twice on the way                                   |
| H23 | The public form of a failure has its tag as `code`                                           |
| H24 | The public form keeps the other fields                                                       |

Each failure comes back in a result. No function here throws for a value inside the domain.

## Input domain

| Id  | Case                                                         | What happens                       |
| --- | ------------------------------------------------------------ | ---------------------------------- |
| I1  | A word that is no target, such as `"Posix"`                  | `NotATarget`                       |
| I2  | A word that every object has, such as `"constructor"`        | `NotATarget`                       |
| I3  | A wrong target with a wrong list                             | `NotATarget`                       |
| I4  | Something that is no list                                    | `NotAList`                         |
| I5  | A list with a hole                                           | `NotAList`                         |
| I6  | An item with another number of parts than two                | `NotAnEntry`                       |
| I7  | An item with a wrong name                                    | `NotAnEntry`                       |
| I8  | An item with a tree of another target                        | `NotAnEntry`                       |
| I9  | An item whose iterator was replaced                          | It is read by index                |
| I10 | A path of another target                                     | `NotAPath`, with what was expected |
| I11 | An absolute path                                             | `NotAPath`, with what was expected |
| I12 | A value that is no path, such as a copy by `structuredClone` | `NotAPath` alone                   |
| I13 | A path, in a tree of routes                                  | `NotAPath` alone                   |
| I14 | A text that no URL has as a name, in a tree of routes        | `NotAName`                         |
| I15 | A parameter with a key too many                              | `NotAName`                         |
| I16 | A value that is no zipper                                    | `NotAZipper`                       |
| I17 | A value that is no tree of the kind of the zipper            | `NotATree`                         |
| I18 | A name of another kind                                       | `NotAName`                         |
| I19 | A change that is no function                                 | `NotAFunction`                     |
| I20 | The limit 0 for calls at once                                | `InvalidConcurrency`               |
| I21 | A limit that is no whole number and not `Infinity`           | `InvalidConcurrency`               |
| I22 | An object without one of the functions `map`, `ap`, and `of` | `NotAnApplicative`                 |

Outside the domain: a revoked `Proxy`, a `Proxy` whose traps lie, an object whose getter throws, and an exception from a function of the program, which reaches the caller.

## Rulings

All are settled. The numbers after "Owner" are those of the owner's list of decisions, which is not in this worktree.

1. (Owner, 183) A parameter in a tree is made by `param`, and never by a text such as `":id"`.
2. (Owner, 191) A second parameter below one entry is refused with a code of its own, which has both names. Two parameters are the same only with the same name and the very same conversion.
3. (Owner, 191) A parameter name twice on one way fails when the route is asked for, and not before.
4. (Owner, 194) The code is `SecondParameter`.
5. (Coordinator) Most exports have no caller in `src` until Z3. `checkApplicative` waits for Z6, and `checkConcurrency` for Z5. This is no finding.
6. (Coordinator) A name that comes again is left out of its failure, because it can come from someone else. The names of parameters are in the failure, because the program wrote them.
7. (Coordinator) `docs`, `README.md`, and `CHANGELOG.md` follow in Z7.

This session makes no claim about speed in a comment.

## Tests to turn green

The patch has them. If an assertion is too weak, you may make it stricter: name the fault that it lets through, show that the stricter test fails with that fault, and list it in the handoff. Never make an assertion looser.

| Id  | File                                    | Must fail for                                                     |
| --- | --------------------------------------- | ----------------------------------------------------------------- |
| T1  | `test/features/checked-trees.test.ts`   | A tree that breaks H9 to H13, and I1 to I9                        |
| T2  | `test/features/checked-zippers.test.ts` | A move that breaks H1 to H8, H14, H15, I10 to I13, and I16 to I19 |
| T3  | `test/features/route-trees.test.ts`     | A tree of routes that breaks H16 to H22, I14, and I15             |
| T4  | `test/features/route-trees.test.ts`     | A name of a route that is shown in another way                    |
| T5  | `test/format/zipper-failures.test.ts`   | A failure that breaks H23 and H24                                 |
| T6  | `test/domain/zipper-kind.test.ts`       | A check that breaks I20 to I22                                    |

## Rules

- Change only the files of the patch. A new test goes into one of its test files. No other existing file may change.
- No casts, non-null assertions, suppression comments, skipped tests, or new allowlist entries.
- Do not commit, do not use the network, and do not install anything.
- Do not run the speed tests (`tools/gates/*-cost.test.ts`), `bun run check`, which includes them, or `bun run check:windows`. GitHub runs them.
- You may run these as often as you like:
  - `git apply` of the spike, and `node --test <files>`
  - `node_modules/.bin/tsc --noEmit -p <project>`, where the project is `.`, `test`, or `tools/gates`
  - `node_modules/.bin/prettier --check .`, and `node_modules/.bin/prettier --write <files>`
  - `node tools/gates/check-<name>.ts`, where the name is `vendor`, `layers`, `lint`, `gate-lint`, or `recursion`
  - `bun run prose`, and `bun run baseline`
- All tests but the speed tests: `node --import ./tools/gates/property-seed.ts --test $(find tools/gates -name '*.test.ts' ! -name '*-cost.test.ts') "test/**/*.test.ts"`. Run nothing else at the same time.
- Before you give `node --test` a pattern, check that it matches a file. Without a file, Node runs every test, the speed tests included.
- If you correct behavior, add a test and watch it fail before the correction. Apart from that, make no deliberate defects. The coordinator plants them after your work.
- On macOS, `tools/gates/disk-names.test.ts` fails in your sandbox with `EPERM` for the name with U+0378. This is expected. Report it in one line, and do not change the test.

## Done when

Your work is complete when every test above passes, the commands above exit 0 with no test skipped, apart from the disk test that the rules name, and the handoff is written. If a command is denied, quote the denial in the handoff and do not get the same result another way. Then finish the work that does not need that command.

The handoff is your final message. It lists what you changed in the patch and why, every file that you read in full, every changed file that you did not read in full, and each command with its exit code. Work left to the coordinator goes under the heading "For the coordinator", and so does a question that this task leaves open, with what the code does now. Neither is a reason to write "Work incomplete", and neither is the disk test. Write those words only if you stopped early.

## For the review of the finished work

Open every path under "Changed paths" of your brief and read it in full, the tests included. In your reply, list each changed path that you did not read in full, or say that there is none. If there is one, write the line `Review incomplete: <reason>`, as the last part of your brief describes.

## For the coordinator alone

- After each review, run `coverage-by-file.py` on its log and compare the result with the reviewer's own list.
- After each launch that changes files: read the whole difference, plant the 49 defects of `defects-z2.json`, all caught in the spike, and run a round on GitHub, on the branch `probe/z2`.
