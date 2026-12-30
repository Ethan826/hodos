# Z3: the public functions of `hodos-path/zipper`

The fourth session for the entry `hodos-path/zipper`. The trees (Z1a), the zipper (Z1b), and the checks (Z2) are in the base. This session adds the functions that a program calls, for trees of files and for trees of routes, and the types that let a zipper over routes remember its way. `package.json` does not list the entry yet, so nobody can import it from the package. That comes in Z6.

Read `AGENTS.md`, `docs/code-style.md`, and `docs/architecture.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total`, and `decision-core-architecture`. `AGENTS.md` lists other skills, which are not in this worktree. The coordinator follows those.

## Start from the spike

Run `git apply docs/plans/2026-12-29-z3-public-spike.patch`. It has all the code and tests of this session, in 17 files:

| File in `src`                                          | Content                                                                               |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `facade/zipper/making.ts`                              | `tree`, `safeTree`, `routeTree`, and `safeRouteTree`                                  |
| `facade/zipper/reading.ts`                             | `zipper`, `extract`, `children`, `segments`, `focus`, and `root`                      |
| `facade/zipper/moving.ts`                              | `safeDown`, `safeUp`, `safeFollow`, and `safeRouteTo`                                 |
| `facade/zipper/editing.ts`                             | `safeInsert`, `safeRemove`, and `safeRename`                                          |
| `facade/zipper/replacing.ts`                           | `edit` and `replace`                                                                  |
| `facade/zipper/typed.ts`, `named-types.ts`, `index.ts` | One function with the types of a route, the types that a program names, and the entry |
| `domain/route-zipper.ts`                               | The types of the way. They exist only for the compiler                                |

The tests are listed below. Their helper is `test/facade/zipper-subjects.ts`. `zipper-moves-cost.fixtures.ts` and its test get two more workloads.

Read every line as a strict reviewer would, against `docs/code-style.md`, the four skills, and the rulings, and correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is. Keep the names and types of the exported functions, because the later sessions use them. If one has to change, say why in the handoff.

## What has to hold

| Id  | Fact                                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------ |
| H1  | `safeDown` goes to the entry with the name                                                                         |
| H2  | `safeUp` goes to the folder above, with every edit made below it                                                   |
| H3  | `safeUp` right after `safeDown` gives the very zipper from before                                                  |
| H4  | `safeFollow` of two joined paths ends where following one and then the other ends, and fails when one of them does |
| H5  | `safeFollow` takes the path of a file and of a directory                                                           |
| H6  | `safeInsert` adds the last entry, and stays at the focus                                                           |
| H7  | `safeRemove` takes the entry out, and goes to the folder above                                                     |
| H8  | `safeRename` keeps the place among the others                                                                      |
| H9  | `replace` puts a tree at the focus, and changes nothing else                                                       |
| H10 | `edit` changes the value at the focus, and nothing else                                                            |
| H11 | `edit` works with the zipper first, and in a pipe                                                                  |
| H12 | `tree` keeps the order of the list                                                                                 |
| H13 | `tree` throws a plain `Error` whose `cause` has the failure                                                        |
| H14 | `safeTree` returns that failure                                                                                    |
| H15 | `extract`, `focus`, and `root` give the value, the tree at the focus, and the whole tree                           |
| H16 | `children` gives a zipper at each entry below, in order                                                            |
| H17 | `segments` gives the names from the top to the focus                                                               |
| H18 | `routeTree` takes a text as a fixed name, and what `param` made as a parameter                                     |
| H19 | `safeRouteTo` gives the route to the focus, and it writes a URL                                                    |
| H20 | The route of a way that TypeScript does not know checks its values when it writes a URL                            |
| H21 | A zipper never changes after it was made                                                                           |
| H22 | A tree never changes after it was made                                                                             |
| H23 | An error of the function given to `edit` reaches the caller as it is                                               |

A failure that a right program can meet comes back in a result, in the functions whose names begin with `safe`. A function without `safe` throws only for a value of the wrong kind, and `tree` and `routeTree` also for a wrong list.

## Input domain

| Id  | Case                                                 | What happens                                |
| --- | ---------------------------------------------------- | ------------------------------------------- |
| I1  | A name that no entry has                             | `MissingEntry`                              |
| I2  | A path with a missing name in its middle             | `MissingEntry`                              |
| I3  | `safeUp` at the top                                  | `NoParent`                                  |
| I4  | `safeRemove` at the top                              | `NoParent`                                  |
| I5  | `safeRename` at the top                              | `NoParent`                                  |
| I6  | `safeInsert` with a name that is there               | `NameTaken`                                 |
| I7  | `safeRename` to the name of another entry            | `NameTaken`                                 |
| I8  | `safeRename` to its own name                         | It succeeds                                 |
| I9  | A list in which a name comes twice                   | `RepeatedName`, with the index of the first |
| I10 | An item that is no name with a tree                  | `NotAnEntry`, with its index                |
| I11 | A name of another target                             | `NotAName`                                  |
| I12 | A path of another target                             | `NotAPath`, with what was expected          |
| I13 | A tree of another target                             | `NotATree`                                  |
| I14 | A second parameter in a list                         | `SecondParameter`, with both names          |
| I15 | A second parameter for `safeInsert`                  | `SecondParameter`, with both names          |
| I16 | A second parameter for `safeRename`                  | `SecondParameter`, with both names          |
| I17 | A parameter name twice on the way, for `safeRouteTo` | `RepeatedName`, with that name              |
| I18 | A text that no URL has as a name                     | `NotAName`                                  |
| I19 | The names `__proto__`, `constructor`, and `1`        | They are names like any other               |
| I20 | A value that is no zipper, for `extract`             | It throws `NotAZipper`                      |
| I21 | A value that is no zipper, for `children`            | It throws `NotAZipper`                      |
| I22 | A value that is no zipper, for `segments`            | It throws `NotAZipper`                      |
| I23 | A value that is no zipper, for `focus`               | It throws `NotAZipper`                      |
| I24 | A value that is no zipper, for `root`                | It throws `NotAZipper`                      |
| I25 | A value that is no zipper, for `edit`                | It throws `NotAZipper`                      |
| I26 | A value that is no zipper, for `replace`             | It throws `NotAZipper`                      |
| I27 | A value that is no tree, for `zipper`                | It throws `NotATree`                        |
| I28 | A tree of another target, for `replace`              | It throws `NotATree`                        |
| I29 | A change that is no function, for `edit`             | It throws `NotAFunction`                    |

Outside the domain: a revoked `Proxy`, a `Proxy` whose traps lie, an object whose getter throws, and an exception from the function given to `edit`, which reaches the caller.

## Rulings

All are settled. The numbers after "Owner" are those of the owner's list of decisions, which is not in this worktree.

1. (Owner, 183) Hodos does not say which entries are files and which are folders. The value can. A parameter in a tree is made by `param`, and never by a text such as `":id"`.
2. (Owner, 191) An entry has at most one parameter just below it. TypeScript refuses a second one in a list that is written out, and the program refuses it in any other list, with `SecondParameter`.
3. (Owner, 191) The type of a route zipper remembers the names by which the program moved, so the route has the types of its values. It forgets them for a name that is not one literal, and for `children`.
4. (Owner, 194) The names and the promises of these functions, as they are in the spike.
5. (Owner, 198) Names that differ only in letter case are two names, on Windows too.
6. (Coordinator) The tests of the types come in Z4, with `extend` and `map`. The coordinator runs them on the result of each launch of this session. This is no finding. If a type looks wrong to you, say so with an example.
7. (Coordinator) Comments name `map`, `extend`, and the entry `hodos-path/zipper`, which come in later sessions. This is no finding.
8. (Coordinator) Nine functions have an overload that says `unknown`, with a comment that gives the reason: `safeDown`, `safeUp`, `safeInsert`, `safeRemove`, `safeRename`, `edit`, `replace`, `zipper`, and `findRoute`. The core knows nothing of ways, so the types above add them. This is how the released `typed.ts` of the routes does it, and it is no escape hatch.
9. (Coordinator) `package.json`, the gates of the package, `docs`, `README.md`, and `CHANGELOG.md` follow in Z6 and Z7.
10. (Coordinator) `edit` chooses its call style in the facade, as `append` of the released routes does. `isWaiting` adds only a type to `isSingleton`, which both use. Z7 brings `docs/architecture.md` up to date.

## Claims about speed

Each is in a doc comment, and `tools/gates/zipper-moves-cost.test.ts` measures it on the functions of the core, which these functions call once. If you add or change such a claim, name its test in the handoff. The test sets an upper limit: with 16 times as many entries, a growing call may take 100 times as long, and a steady one 4 times. That a copy takes at least time in proportion follows from the code.

| Claim                                                                    | Workload      |
| ------------------------------------------------------------------------ | ------------- |
| `safeDown` takes the same time however many entries the folder has       | `down`        |
| `safeUp` after an edit takes time in proportion to the number of entries | `upAfterEdit` |
| `safeUp` without an edit copies nothing                                  | `upUnchanged` |
| `safeInsert` copies the list of entries at each call                     | `insert`      |

## Tests to turn green

The patch has them. If an assertion is too weak, you may make it stricter: name the fault that it lets through, show that the stricter test fails with that fault, and list it in the handoff. Never make an assertion looser.

| Id  | File                                      | Must fail for                                                      |
| --- | ----------------------------------------- | ------------------------------------------------------------------ |
| T1  | `test/facade/zipper.test.ts`              | An example that breaks H3, H5, H13 to H15, H21, H22, or I10 to I13 |
| T2  | `test/facade/zipper-search.test.ts`       | A move that differs from the oracle                                |
| T3  | `test/facade/zipper-edits-search.test.ts` | An edit that differs from the oracle                               |
| T4  | `test/facade/zipper-routes.test.ts`       | A tree of routes that breaks H18 to H20, or I14 to I18             |
| T5  | `test/facade/zipper-wrong-values.test.ts` | A function that breaks H11, H12, H23, or I20 to I29                |
| T6  | `tools/gates/zipper-moves-cost.test.ts`   | A call whose time grows too fast. GitHub runs it                   |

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
  - `node tools/gates/zipper-moves-cost.fixtures.ts <workload> 10 1`, which tries a workload once at a tiny size
  - `bun run prose`, and `bun run baseline`
- All tests but the speed tests: `node --import ./tools/gates/property-seed.ts --test $(find tools/gates -name '*.test.ts' ! -name '*-cost.test.ts') "test/**/*.test.ts"`. Run nothing else at the same time.
- Before you give `node --test` a pattern, check that it matches a file. Without a file, Node runs every test, the speed tests included.
- In every launch, a correction included, run all tests but the speed tests after your last change. `bun run check` is the only command that you may not use for this.
- If you correct behavior, add a test and watch it fail before the correction. Apart from that, make no deliberate defects. The coordinator plants them after your work.
- On macOS, `tools/gates/disk-names.test.ts` fails in your sandbox with `EPERM` for the name with U+0378. This is expected. Report it in one line, and do not change the test.

## Done when

Your work is complete when T1 to T5 pass, the commands above exit 0 with no test skipped, apart from the disk test that the rules name, and the handoff is written. If a command is denied, quote the denial in the handoff and do not get the same result another way. Then finish the work that does not need that command.

The handoff is your final message. It lists what you changed in the patch and why, every file that you read in full, every changed file that you did not read in full, and each command with its exit code. Work left to the coordinator goes under the heading "For the coordinator", and so does a question that this task leaves open, with what the code does now. Neither is a reason to write "Work incomplete", and neither is the disk test. Write those words only if you stopped early.

## For the review of the finished work

Open every path under "Changed paths" of your brief and read it in full, the tests included. In your reply, list each changed path that you did not read in full, or say that there is none. If there is one, write the line `Review incomplete: <reason>`, as the last part of your brief describes.

## For the coordinator alone

- After each review, run `coverage-by-file.py` on its log and compare the result with the reviewer's own list.
- After each launch that changes files: read the whole difference, plant the 51 defects of `defects-z3.json`, run the tests of types that are prepared for Z4 on the result, and run a round on GitHub, on the branch `probe/z3`.

## Task review

Claude reviewed the first version of this task and its spike on 2026-12-29 (my91xpvr-bxf6l0), with six findings. The coordinator checked each.

| Finding                                                                | Answer                                                                            |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| F1, ruling 8 speaks of three functions, and nine have such an overload | Ruling 8 names all nine                                                           |
| F2, no test that the functions without `safe` throw for a wrong value  | `zipper-wrong-values.test.ts`, with a row for each function                       |
| F3, T1 does not test H11 and H12                                       | T5 does                                                                           |
| F4, the speed test sets only an upper limit                            | The section on speed says so, and the title of the test is right for `insert` too |
| F5, "Done when" asks for a speed test that the implementer may not run | T1 to T5 are enough                                                               |
| F6, `edit` chooses its call style in the facade                        | Ruling 10                                                                         |
