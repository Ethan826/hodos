# Z5: `traverse` and `sequence`, for results and for promises

The sixth session for the entry `hodos-path/zipper`. The base has trees, zippers, moves, edits, `map`, and `extend`. This session adds the functions that run a step for every entry of a tree when the step can fail or takes time. `safeTraverse` takes a step that gives a `SafeResult`, and gives one result with a whole tree. `traverseAsync` does the same for a step that gives a promise, and can run several at once. `safeSequence` and `sequenceAsync` take a tree that already has the results or the promises in it. `package.json` does not list the entry yet, so nobody can import it from the package. That comes in Z7.

Read `AGENTS.md`, `docs/code-style.md`, and `docs/architecture.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total`, and `decision-core-architecture`. `AGENTS.md` lists other skills, which are not in this worktree. The coordinator follows those.

## Start from the spike

This worktree already has Effect 4.2.3 in `package.json` and `bun.lock`, and it is installed. Run `git apply docs/plans/2026-12-29-z5-traverse-spike.patch`. It has all the code and tests of this session, in 29 files:

| File in `src` | Content |
| --- | --- |
| `domain/type-classes.ts` | `composeK`, and the interfaces `Extend`, `Comonad`, and `Traversable` |
| `domain/traverse-list.ts` | A step for each item of a list, joined as any `Applicative` says |
| `domain/traverse-results.ts` | The same for `Result`, which stops at the first failure |
| `domain/zipper-traverse.ts`, `zipper-instances.ts` | `traverse` for trees and zippers, and their instances |
| `features/checked-changes.ts` | `traversalOf` checks a zipper and a step, and takes them apart |
| `facade/safe-result.ts` | Exports two helpers that it already had |
| `facade/zipper/changing.ts` | `traversalOrThrow`, which keeps what TypeScript knows about the way |
| `facade/zipper/traversing.ts`, `promises.ts`, `index.ts` | The four public functions, and the entry |

Read every line as a strict reviewer would, against `docs/code-style.md`, the four skills, and the rulings, and correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is. Keep the names and types of the exported functions, because the later sessions use them. If one has to change, say why in the handoff.

## What has to hold

The last column names the tests that have to show the fact. They are listed under "Tests to turn green".

### `safeTraverse` and `safeSequence`

| Id | Fact | Tests |
| --- | --- | --- |
| H1 | `safeTraverse` gives each new value to the entry whose value the step got | T2 |
| H2 | After a failure, `safeTraverse` does not call the step again | T2 |
| H3 | The result of a failed traversal is the first failure in the order of the tree | T2 |
| H4 | The step gets the value and no other argument | T2 |
| H5 | `safeSequence` collects the results in the tree | T2 |
| H6 | A step can give `undefined` as a value | T3 |
| H7 | A traversal works for a folder with 200,000 entries, and for 100,000 folders inside each other | T6 |
| H8 | `extend` works out what `safeTraverse` then loads | T7 |
| H5b | `safeSequence` gives the first failure in the order of the tree | T2 |
| H7b | In such a large tree, each entry gets its own new value | T6 |
| H9 | `traverseList` keeps each of 200,000 items in its place | T1 |
| H10 | `traverse` keeps the value of each of 100,000 folders inside each other | T1 |

### `traverseAsync` and `sequenceAsync`

| Id | Fact | Tests |
| --- | --- | --- |
| A1b | A limit of `undefined` is one call at a time too | T4 |
| A1 | Without a limit, one call runs at a time | T4 |
| A2 | Never more calls than the limit run at once | T4 |
| A3 | As many calls as the limit run at once | T4 |
| A4 | Each result has the place of its value, whatever order the promises end in | T4 |
| A5 | After a rejection that is known, no call starts | T5 |
| A6 | After a step that throws, no call starts | T5 |
| A7 | If several fail, the reason is that of the first in time | T4 |
| A8 | Several failures leave no rejection that nobody handles | T8 |
| A9 | `sequenceAsync` is rejected as soon as one promise is | T4 |
| A9b | `sequenceAsync` does not wait for a promise that never ends | T4 |
| A10 | A limit of `Number.MAX_SAFE_INTEGER` is accepted | T4 |

T5 lists exactly which calls start around a failure. The comment of `traverseAsync` explains them.

### Laws and order

| Id | Fact | Tests |
| --- | --- | --- |
| L1 | `traverse` obeys the law of identity | T1 |
| L2 | The steps run in the order of the tree, whatever the focus is | T1 |
| L3 | A list with an odd length keeps its last item | T1 |
| L4 | `composeK` runs the first step before the second | T1 |
| L5 | The comonad of the zipper has the `extend` of the zipper | T1 |
| L6 | The traversal of a tree gives a tree with the same entries | T1 |

T1 checks the laws that the comments in `type-classes.ts` list: those of `Comonad` for the zipper, those of `Traversable` for the zipper and the tree, and those of `composeK` for `Option` and `Result`.

### What TypeScript has to know

The way is the list of names by which a program moved from the top of a tree of routes to the focus. A `RouteZipper` has it in its type.

| Id | Fact | Tests |
| --- | --- | --- |
| K1 | `safeTraverse` keeps the type of the failure | T11 |
| K2 | TypeScript refuses a step for `safeTraverse` that gives no result | T11 |
| K3 | TypeScript refuses a tree without results for `safeSequence` | T11 |
| K4 | TypeScript refuses a step for `traverseAsync` that gives no promise | T11 |
| K5 | TypeScript refuses a tree without promises for `sequenceAsync` | T11 |
| K6 | TypeScript refuses a limit that is no number | T11 |
| W1 | `safeTraverse` keeps the way that TypeScript knows | T12 |
| W2 | `safeSequence` keeps the way | T12 |
| W3 | `traverseAsync` keeps the way | T12 |
| W4 | `sequenceAsync` keeps the way | T12 |

### The exception in the lint

| Id | Fact | Tests |
| --- | --- | --- |
| G1 | Only `promises.ts` may wait and loop | T9 |
| G2 | `promises.ts` keeps the ban on `throw` | T9 |

## Input domain

Each function takes a zipper over a tree of files of one of the four targets, or over a tree of routes, with values of any type.

| Id | Fact | Tests |
| --- | --- | --- |
| I7-posix | The kind of the names stays, in a tree of the target `posix` | T3 |
| I7-win32 | The kind of the names stays, in a tree of the target `win32` | T3 |
| I7-url | The kind of the names stays, in a tree of the target `url` | T3 |
| I7-native | The kind of the names stays, in a tree of the target `native` | T3 |
| I7-route | The way in a tree of routes stays | T3 |

These inputs have an answer of their own. The functions for promises throw at once too, and give no rejected promise:

| Id | Input | Answer | Tests |
| --- | --- | --- | --- |
| I1a | A value that is no zipper, for `safeTraverse` | It throws `NotAZipper` | T3 |
| I1b | A value that is no zipper, for `safeSequence` | It throws `NotAZipper` | T3 |
| I2a | A value that is no zipper, for `traverseAsync` | It throws `NotAZipper` | T3 |
| I2b | A value that is no zipper, for `sequenceAsync` | It throws `NotAZipper` | T3 |
| I3 | A step that is no function, for `safeTraverse` | It throws `NotAFunction` | T3 |
| I4 | A step that is no function, for `traverseAsync` | It throws `NotAFunction` | T3 |
| I5a | A limit of 0 | It throws `InvalidConcurrency` | T4 |
| I5b | A limit of -1 | It throws `InvalidConcurrency` | T4 |
| I5c | A limit of 1.5 | It throws `InvalidConcurrency` | T4 |
| I5d | A limit of `NaN` | It throws `InvalidConcurrency` | T4 |
| I5e | A limit of `-Infinity` | It throws `InvalidConcurrency` | T4 |
| I6a | A limit above `Number.MAX_SAFE_INTEGER` | It throws `InvalidConcurrency` | T3 |
| I6b | A limit that is a text | It throws `InvalidConcurrency` | T3 |
| I6c | A limit of `null` | It throws `InvalidConcurrency` | T3 |
| I6d | A limit that is an object | It throws `InvalidConcurrency` | T3 |

Outside the domain:

- a revoked `Proxy`, a `Proxy` whose traps lie, and an object whose getter throws
- a step that changes the values it gets
- a step that gives something else than its type says. TypeScript refuses such a step (K2 and K4). In a program without types, a step for `safeTraverse` that gives a number leads to a failure whose `error` is `undefined`
- an object with `then` that is no `Promise`, and a promise whose `catch` was replaced. TypeScript refuses the first
- options that are `null` or no object. TypeScript refuses them. `null` leads to a `TypeError` at once, before anything starts

Errors and the order of the checks:

| Id | Fact | Tests |
| --- | --- | --- |
| I8a | An error that the step of `safeTraverse` throws reaches the caller as it is | T3 |
| I8b | An error that the step of `traverseAsync` throws is the reason of the rejection | T3 |
| I8c | The reason of a rejected promise is the reason of the rejection | T3 |
| I9a | The zipper is checked before the step | T3 |
| I9b | The step is checked before the limit | T3 |

## Rulings

All are settled. The numbers after "Owner" are those of the owner's list of decisions, which is not in this worktree. A reviewer may challenge a ruling of the coordinator that states a fact, with a command that shows the opposite.

1. (Owner, 191) "Approved.", to the proposal that promises and loops are allowed in one facade file, for `traverse` and `sequence` with promises, with one call at a time by default. (Owner, 218) "Approved.", to a variable that changes and an array that it fills, in the same file. The file is `src/facade/zipper/promises.ts`, and no other file may do any of this. The changes in `tools/gates/lint-config.js` and `lint-config.test.ts` are this exception, and T9 checks its limits.
2. (Owner, 185) "That also exposes a `sequence`?" So `sequence` is public beside `traverse`. (Owner, 194) "Yes to all", to a list with the names `traverseAsync` and `sequenceAsync`.
3. (Owner, 214) "Let's recommend the upgrade as ^4.2.2", for the lowest version for users. (Owner, 215) "Hold on, let's do 4.2.3 for development." `package.json` has both. Do not change them.
4. (Coordinator) `traverse-list.ts`, `zipper-traverse.ts`, `zipper-instances.ts`, and `composeK` have no user in the facade yet. The entry for fp-ts uses them in Z7. This is no finding.
5. (Coordinator) `traversalOrThrow` has an overload that says `unknown`, as `extend` and `map` have. The core knows nothing of ways, so the type above adds them. It is no escape hatch.
6. (Coordinator) `put` needs one new value for each old one. In this session the list always comes from our own code, which gives one value for each. A list from another library comes in with the adapters, and the answer to a wrong length is decided there.
7. (Coordinator) Z6 has the entries for Effect and neverthrow, Z7 the entry for fp-ts and the gates of the package, and Z8 the documents and the proofs. The coordinator keeps a list of the tests that wait for them.

## Claims about speed

`tools/gates/zipper-moves-cost.test.ts` measures each claim. If you add or change one, name its test in the handoff. The test sets an upper limit: with 16 times as many entries, a call may take 100 times as long, and growth like a square would take 256 times. So it excludes a square, and it cannot show n log n. That follows from the code, which joins neighbors into lists of 2, 4, 8, and more items, and copies each item once for each doubling. In the run 52866918666 on GitHub, the three workloads below took about 8 to 23 times as long, on five machines. The same test allows 9 times the memory.

| Claim | Workload |
| --- | --- |
| `traverseList` takes time as n log n, for one wide folder | `traverseWide` |
| The same, for folders inside each other | `traverseDeep` |
| `traverseResults` calls the step once for each item | `resultsWide` |

No test measures that `traverseList` nests only log n deep. That follows from the code too.

## Tests to turn green

The patch has them. If an assertion is too weak, you may make it stricter: name the fault that it lets through, show that the stricter test fails with that fault, and list it in the handoff. Never make an assertion looser. If you shorten a test, name each case that it loses.

| Id | File | Who runs it |
| --- | --- | --- |
| T1 | `test/domain/zipper-instances.test.ts` | You |
| T2 | `test/facade/zipper-traverse.test.ts` | You |
| T3 | `test/facade/zipper-traverse-inputs.test.ts` | You |
| T4 | `test/facade/zipper-promises.test.ts` | You |
| T5 | `test/facade/zipper-promise-failures.test.ts` | You |
| T6 | `test/facade/zipper-large.test.ts` | You |
| T7 | `test/facade/zipper-route-values.test.ts` | You |
| T8 | `tools/gates/zipper-rejections.test.ts` | You |
| T9 | `tools/gates/zipper-lint.test.ts` | You |
| T10 | `tools/gates/lint-config.test.ts` | You |
| T11 | `tools/gates/zipper-types.test.ts` | GitHub |
| T12 | `tools/gates/zipper-route-types.test.ts` | GitHub |
| T13 | `tools/gates/zipper-moves-cost.test.ts` | GitHub |

T11 and T12 compile a program for each case, which takes minutes. If you change a type or one of these two files, you may run the file that it concerns once.

`tools/gates/disk-names.test.ts` fails in your sandbox with `EPERM`, because it writes to the disk. That is expected, it has nothing to do with this task, and you do not have to run it.

## Rules

- Change only the files of the patch. A new test goes into one of its test files. No other existing file may change, except those of the commit 6dd2f5b for a finding of the review (see the section for the review).
- No casts, non-null assertions, suppression comments, skipped tests, or new allowlist entries. The programs that T11 and T12 compile follow this rule too, apart from a line that has to show such a mistake.
- The comments cite papers and pages. The coordinator opened the three pages of fp-ts, the page of the Haskell library `comonad`, and the paper of Jaskelioff and Rypacek, and checked the title and authors of the others. If you want another source, name it in the handoff.
- Do not commit, do not use the network, and do not install anything.
- Other projects share this machine, so do not run the whole suite, the speed tests (`tools/gates/*-cost.test.ts`), `bun run check`, or `bun run check:windows`. GitHub runs them. If another text of your brief offers `bun run check`, this rule goes first.
- You may run these, in a correction too:
  - `git apply` of the spike, and `node --test <files>` with T1 to T10 and with the tests of files that you changed
  - `node_modules/.bin/tsc --noEmit -p <project>`, where the project is `.`, `test`, or `tools/gates`
  - `node_modules/.bin/prettier --check .`, and `node_modules/.bin/prettier --write <files>`
  - `node tools/gates/check-<name>.ts`, where the name is `vendor`, `layers`, `lint`, `gate-lint`, or `recursion`
  - `node tools/gates/zipper-moves-cost.fixtures.ts <workload> 10 1`, which tries a workload once at a tiny size
  - `bun run prose`, and `bun run baseline`
- In every launch, a correction included, run T1 to T10 after your last change, and then each of the static checks once.
- Before you give `node --test` a pattern, check that it matches a file. Without a file, Node runs every test, the speed tests included.
- If you correct behavior, add a test and watch it fail before the correction. Apart from that, make no deliberate defects. The coordinator plants them after your work.

## Done when

Your work is complete when T1 to T10 pass with no test skipped, the static checks above exit 0, and the handoff is written. If a command is denied, quote the denial in the handoff and do not get the same result another way. Then finish the work that does not need that command.

The handoff is your final message. It lists what you changed in the patch and why, every file that you read in full, every changed file that you did not read in full, and each command with its exit code. Work left to the coordinator goes under the heading "For the coordinator", and so does a question that this task leaves open, with what the code does now. Neither is a reason to write "Work incomplete". Write those words only if you stopped early.

## For the review of the finished work

Open every path under "Changed paths" of your brief and read it in full, the tests included. In your reply, list each changed path that you did not read in full, or say that there is none. If there is one, write the line `Review incomplete: <reason>`, as the last part of your brief describes.

The commit 6dd2f5b came after the last review of Z4, and no reviewer has read it. Read its changes with `git show 6dd2f5b` too, and report a finding in them as in any other file. A correction may change its files for such a finding, although they are not in the patch.

## Task review

Claude reviewed the first version of this task and its spike on 2026-12-30 (myafae9c-sg00ed), with 13 findings. The coordinator checked each.

| Finding | Answer |
| --- | --- |
| F1, the exception in the lint allows more than the owner was asked | The owner has approved the rest too, for this file only. Ruling 1 has both approvals |
| F2, H7 checks only the value at the top | T6 compares every value. T1 runs `traverseList` and `traverse` at such sizes. The rows are H7b, H9, and H10 |
| F3, `safeSequence` is tested only without a failure | A new test, with the row H5b |
| F4, the test of A9 passes for a version that waits | A test with promises that never end, with the row A9b |
| F5, no fact for errors that reach the caller | The rows I8a to I8c, and a test that compares the error itself |
| F6, limits at the edge, and the order of the checks | The rows A1b, A10, I9a, and I9b |
| F7, options that are `null` | Outside the domain |
| F8, `sequenceAsync` is compared with `Promise.all` | The comment no longer does that. Such objects are outside the domain |
| F9, calls that read from the inside out, and a comparison without a name | They use `pipe`, and the comparison is `isPastEnd` |
| F10, a comment that is false for a chain of folders | It was corrected in 346e2c2. The review read the older commit |
| F11, two rules contradict each other | The rule has the exception |
| F12, a list with the wrong name | It is called `removedSelectors` |
| F13, facts that the sandbox cannot check | The coordinator checked them. The limit for memory is in the section on speed |

## For the coordinator alone

- After each review, run `coverage-by-file.py` on its log and compare the result with the reviewer's own list.
- After each launch that changes files: read the whole difference, and run on GitHub the round on `probe/z5`, and on `probe/z5-heavy` the 67 defects of `defects-z5.json` with the tests of types of the spike.
