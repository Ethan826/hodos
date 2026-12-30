# Z4: `extend`, `map`, and the tests of the types of zippers

The fifth session for the entry `hodos-path/zipper`. The base has trees, zippers, and the public functions that move and edit. This session adds two functions that look at the whole tree. `map` changes the value of every entry. `extend` gives every entry a new value that is worked out from a zipper at that entry, such as the size of a folder with everything below it. The session also adds the tests of the types, which Z3 left out, and tests with larger random trees. `package.json` does not list the entry yet, so nobody can import it from the package. That comes in Z6.

Read `AGENTS.md`, `docs/code-style.md`, and `docs/architecture.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total`, and `decision-core-architecture`. `AGENTS.md` lists other skills, which are not in this worktree. The coordinator follows those.

## Start from the spike

Run `git apply docs/plans/2026-12-29-z4-extend-spike.patch`. It has all the code and tests of this session, in 18 files:

| File in `src` | Content |
| --- | --- |
| `domain/zipper-rebuild.ts` | `rebuild` makes a tree with new values. `valuesOf` lists the values, and `fill` puts a list of values into a tree |
| `domain/zipper-extend.ts` | `extend` and `map` on checked values |
| `features/checked-changes.ts` | The same two with checks of the arguments |
| `facade/zipper/changing.ts`, `index.ts` | The two public functions, and the entry |
| `domain/route-zipper.ts` | `CheckEntries` refuses a second parameter before a spread list too |

Read every line as a strict reviewer would, against `docs/code-style.md`, the four skills, and the rulings, and correct what falls short, the comments included. If you find nothing to correct in a file, leave it as it is. Keep the names and types of the exported functions, because the later sessions use them. If one has to change, say why in the handoff.

## What has to hold

The last column names the tests that have to show the fact. They are listed under "Tests to turn green".

| Id | Fact | Tests |
| --- | --- | --- |
| H1 | `extend` gives each entry what `change` gives for a zipper at that entry | T2 |
| H2 | `extend` gives the focus the value for the focus | T2 |
| H3 | `extend` keeps the order of the entries | T2 |
| H4 | `extend` keeps the focus | T2 |
| H5 | `extend` calls `change` once for each entry | T2 |
| H6 | `map` gives each entry its value after `change` | T2 |
| H7 | `extend` keeps a value that is `undefined` | T2 |
| H8 | `valuesOf` gives the values in reading order | T1 |
| H9 | `fill` puts each value at the entry with its number | T1 |
| H10 | `fill` keeps an edit that no `up` has put into the folder above | T1 |
| H11 | `map` works for a tree of 200,000 levels | T1 |
| H12 | `valuesOf` works for a tree of 200,000 entries | T1 |
| H13 | A zipper that `map` made cannot be changed | T1 |
| H7b | `extend` puts `undefined` in the place of another value | T2 |
| H12b | `valuesOf` gives a value for every entry of a tree of 200,000 levels | T1 |
| H15-posix | `extend` and `map` keep the kind of the names in a tree of the target `posix` | T2 |
| H15-win32 | `extend` and `map` keep the kind of the names in a tree of the target `win32` | T2 |
| H15-url | `extend` and `map` keep the kind of the names in a tree of the target `url` | T2 |
| H15-native | `extend` and `map` keep the kind of the names in a tree of the target `native` | T2 |
| H16 | `extend` and `map` keep a tree of routes, so `safeRouteTo` still gives the route | T2 |
| H14 | `map` works for a folder with 200,000 entries | T1 |
| N1 | Moves up and down end where the joined move ends | T4 |
| N2 | A move to a name that is missing fails, also when the joined move succeeds | T4 |
| P1 | A long series of moves and edits gives what the oracle gives | T5 |
| P2 | Following joined paths is following each, in larger trees | T5 |
| S1 | `console.log` shows the names of a tree | T6 |
| S2 | `console.log` shows the way to the focus of a zipper | T6 |
| S3 | Trees with different values are not deeply equal | T6 |
| P3 | Two names that differ only in their Unicode form are two names | T5 |
| L1 | `extend(focused, extract)` changes nothing | T2 |
| L2 | `extract` after `extend` gives what `change` gives for the focus | T2 |
| L3 | Two calls of `extend` one after the other are one call that runs both functions | T2 |

T4 also checks the rules of its own helper `Nav`, a path that goes up and then down. Those tests are about the helper, so that the others can rely on it. Hodos has no such path.

L1 to L3 are the laws of a comonad. A program that relies on them can join two calls of `extend` into one.

## What TypeScript has to know

The way is the list of names by which a program moved from the top of a tree of routes to the focus. A `RouteZipper` has it in its type.

| Id | Fact | Tests |
| --- | --- | --- |
| W1 | `extend` keeps the way that TypeScript knows | T8 |
| W2 | `map` keeps the way that TypeScript knows | T8 |
| W3 | The zipper that `change` gets in `extend` has no known way | T8 |
| W4 | A move by a name of the type `string` loses the way | T8 |
| W5 | A move by a name of the type `"users" \| "me"` loses the way | T8 |
| W6 | A move by a name of the type `never` loses the way | T8 |
| W7 | `safeUp` takes the last name off the way | T8 |
| W8 | The type of `safeUp` at the top has no zipper | T8 |
| W9 | `safeRename` changes the last name of the way | T8 |
| W10 | Two zippers with different ways have different types | T8 |
| W11 | A program cannot give a way to a zipper that has none | T8 |
| W12 | The route to the focus has the types of its values | T8 |
| W13 | TypeScript refuses a way with one parameter name twice | T8 |
| W14 | TypeScript refuses a second parameter in a list that is written out | T8 |
| W15 | TypeScript refuses a second parameter before a spread list, for `routeTree` | T8 |
| W16 | TypeScript refuses a second parameter before a spread list, for `safeRouteTree` | T8 |
| W17 | A list that is not written out compiles | T8 |
| K1 | TypeScript refuses a text as a name in a tree of files | T7 |
| K2 | TypeScript refuses a path of another target | T7 |
| K3 | TypeScript refuses a tree with other names or values for `replace` | T7 |
| K4 | TypeScript refuses `safeRouteTo` for a zipper over files | T7 |

## Input domain

Each function takes a zipper over a tree of files of one of the four targets, or over a tree of routes, with values of any type. These inputs have an answer of their own:

| Id | Input | Answer | Tests |
| --- | --- | --- | --- |
| I1 | A value that is no zipper, for `extend` | It throws `NotAZipper` | T3 |
| I2 | A value that is no zipper, for `map` | It throws `NotAZipper` | T3 |
| I3 | A change that is no function, for `extend` | It throws `NotAFunction` | T3 |
| I4 | A change that is no function, for `map` | It throws `NotAFunction` | T3 |

Outside the domain: a revoked `Proxy`, a `Proxy` whose traps lie, an object whose getter throws, a `change` that changes the values it gets, and an exception from `change`, which reaches the caller.

## Rulings

All are settled. The numbers after "Owner" are those of the owner's list of decisions, which is not in this worktree.

1. (Owner, 194) The names and the promises of `extend` and `map`, as they are in the spike. They take the zipper first, as `safeDown` and `replace` do. The page that the owner approved shows `extend(zipper(site), titles)`. The rule of `docs/code-style.md` about the second call style is for functions of Effect that this project writes again for its own code.
2. (Owner, 191) The type of a route zipper remembers the names by which the program moved. In `extend`, the function gets a zipper at every entry, so TypeScript cannot know a way there.
3. (Coordinator) `valuesOf`, `fill`, and the field `order` have no user in `src` yet. `traverse` uses them in Z5. They are here because `rebuild` is written around them. This is no finding.
4. (Coordinator) `extend` and `map` each have an overload that says `unknown`, with a comment that gives the reason. The core knows nothing of ways, so the type above adds them. The functions of Z3 do the same, and it is no escape hatch.
5. (Coordinator) Z5 and Z6 bring back the cases for `safeTraverse`, `safeSequence`, Effect, neverthrow, and fp-ts in the tests of types. The coordinator keeps a list of them.
6. (Coordinator) TypeScript does not refuse two parameters that come after a spread list, as in `[...list, [id, leaf], [slug, leaf]]`. The program refuses them with `SecondParameter`. This is no finding.
7. (Coordinator) `package.json`, the gates of the package, `docs`, `README.md`, and `CHANGELOG.md` follow in Z6 and Z7.

## Claims about speed

`tools/gates/zipper-moves-cost.test.ts` measures each claim. If you add or change one, name its test in the handoff. The test sets an upper limit: with 16 times as many entries, a call may take 100 times as long, and growth like a square would take 256 times. So it excludes a square, and it cannot show n log n. That follows from the code: `unfold` joins runs of 1, 2, 4, and more items, and copies each item once for each doubling. On GitHub the calls took 11 to 25 times as long.

| Claim | Workload |
| --- | --- |
| The time of `extend` grows a little faster than the number of entries, for one wide folder | `extendWide` |
| The same, for folders inside each other | `extendDeep` |
| `map` is an `extend` | `mapWide` |

## Tests to turn green

The patch has them. If an assertion is too weak, you may make it stricter: name the fault that it lets through, show that the stricter test fails with that fault, and list it in the handoff. Never make an assertion looser. If you shorten a test, name each case that it loses.

| Id | File | Who runs it |
| --- | --- | --- |
| T1 | `test/domain/zipper-rebuild.test.ts` | You |
| T2 | `test/facade/zipper-extend.test.ts` | You |
| T3 | `test/facade/zipper-wrong-values.test.ts` | You |
| T4 | `test/facade/zipper-nav.test.ts` | You |
| T5 | `test/facade/zipper-properties.test.ts` | You |
| T6 | `tools/gates/zipper-shown.test.ts` | You |
| T7 | `tools/gates/zipper-types.test.ts` | GitHub |
| T8 | `tools/gates/zipper-route-types.test.ts` | GitHub |
| T9 | `tools/gates/zipper-moves-cost.test.ts` | GitHub |

T7 and T8 compile a program for each case, which takes minutes. If you change a type or one of these two files, you may run the file that it concerns once.

## Rules

- Change only the files of the patch. A new test goes into one of its test files. No other existing file may change.
- No casts, non-null assertions, suppression comments, skipped tests, or new allowlist entries. The programs that T7 and T8 compile follow this rule too, apart from a line that has to show such a mistake.
- The comment of `extend` cites a paper by its DOI. The coordinator opened the link and checked its title and authors. If you want another source, name it in the handoff.
- Do not commit, do not use the network, and do not install anything.
- Other projects share this machine, so do not run the whole suite, the speed tests (`tools/gates/*-cost.test.ts`), `bun run check`, or `bun run check:windows`. GitHub runs them.
- You may run these:
  - `git apply` of the spike, and `node --test <files>` with T1 to T6 and with the tests of files that you changed
  - `node_modules/.bin/tsc --noEmit -p <project>`, where the project is `.`, `test`, or `tools/gates`
  - `node_modules/.bin/prettier --check .`, and `node_modules/.bin/prettier --write <files>`
  - `node tools/gates/check-<name>.ts`, where the name is `vendor`, `layers`, `lint`, `gate-lint`, or `recursion`
  - `node tools/gates/zipper-moves-cost.fixtures.ts <workload> 10 1`, which tries a workload once at a tiny size
  - `bun run prose`, and `bun run baseline`
- In every launch, a correction included, run T1 to T6 after your last change, and then each of the static checks once.
- Before you give `node --test` a pattern, check that it matches a file. Without a file, Node runs every test, the speed tests included.
- If you correct behavior, add a test and watch it fail before the correction. Apart from that, make no deliberate defects. The coordinator plants them after your work.

## Done when

Your work is complete when T1 to T6 pass with no test skipped, the static checks above exit 0, and the handoff is written. If a command is denied, quote the denial in the handoff and do not get the same result another way. Then finish the work that does not need that command.

The handoff is your final message. It lists what you changed in the patch and why, every file that you read in full, every changed file that you did not read in full, and each command with its exit code. Work left to the coordinator goes under the heading "For the coordinator", and so does a question that this task leaves open, with what the code does now. Neither is a reason to write "Work incomplete". Write those words only if you stopped early.

## For the review of the finished work

Open every path under "Changed paths" of your brief and read it in full, the tests included. In your reply, list each changed path that you did not read in full, or say that there is none. If there is one, write the line `Review incomplete: <reason>`, as the last part of your brief describes.

Four files got small changes after the last review of Z3, and no reviewer has read those changes. Read these parts too, and report a finding in them as in any other file:

- the comment of `IsUnion` in `src/domain/route-zipper.ts`
- the comment of the first overload of `zipper` in `src/facade/zipper/reading.ts`
- the comment of the first overload of `edit` in `src/facade/zipper/replacing.ts`
- the test "a zipper over files has no route" in `test/facade/zipper-routes.test.ts`, with its helper `placesIn`

A correction may change these four files for such a finding, although they are not in the patch.

## For the coordinator alone

- After each review, run `coverage-by-file.py` on its log and compare the result with the reviewer's own list.
- After each launch that changes files: read the whole difference, and run on GitHub the round on `probe/z4`, and on `probe/z4-heavy` the 54 defects of `defects-z4.json` with the tests of types of the spike.

## Task review

Claude reviewed the first version of this task and its spike on 2026-12-29 (my9gl6tz-pg09uu), with eleven findings. The coordinator checked each.

| Finding | Answer |
| --- | --- |
| F1, no link explains "comonad" | The comment has the DOI of the paper |
| F2, the speed test cannot show n log n | The section on speed says what the test shows, and what follows from the code |
| F3, I1 to I4 name no test | They name T3 |
| F4, no fact covers the tests of the helper `Nav` | A paragraph under the facts says what they are for |
| F5, `extend` and `map` take the zipper first | Ruling 1. The owner approved it |
| F6, a compiled program has a non-null assertion | It is gone, and the rule covers these programs |
| F7, the test of H7 cannot see a value that falls back to the old one | A new test, with the row H7b |
| F8, the test of H12 passes for a shorter list | It checks the length, with the row H12b |
| F9, only POSIX trees are tested | New tests for the four targets and for routes, with the rows H15 and H16 |
| F10, only random names show P3 | A test with the two forms of one letter |
| F11, the random trees have the focus at the top | The focus is at a random entry |
