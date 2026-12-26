# D01: three defects of 1.0.0

Terms, approved by the owner on 2026-12-25: one Codex review of this task and at most three paid launches, of which one may be a correction. Each round is tested on GitHub through `probe/d01`.
The first tests and the first spike come from a review of 1.0.0 on the same day.

Read `AGENTS.md`, `docs/code-style.md` and `docs/architecture.md` first, and load the four skills in `.claude/skills`: `readable-functional-code` (with its
`typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`. `AGENTS.md` lists other skills, which are not in this worktree. The coordinator follows those.

## What is wrong

**`uploadSegment` accepts overlong escapes of four to six bytes.** In an overlong escape, a character is written in more bytes than UTF-8 uses for it. `%c0%af` is the slash in two bytes, and
`uploadSegment` refuses that escape. `uploadSegment` accepts the same slash in four bytes:

```ts
posix.safeUploadSegment("x%f0%80%80%ae%f0%80%80%ae%f0%80%80%afy"); // success
```

A server that decodes such escapes turns that name into `x../y`. Rule 8 of [the upload design](2026-12-23-a04-upload-segment-design.md) says that no separator or new dot comes out,
however often a server decodes.

**On Node 26, `uploadSegment` refuses a joiner that Node 24 accepts.** A joiner (U+200C or U+200D) is an invisible character that some scripts need between letters. The pattern
`scriptBeforeJoiner` ends in a character class and `$`. On Node 26.6.0 and 26.7.0 such a pattern does not match a final character of two UTF-16 units, so
`/[^a]$/u.test("\u{1F600}")` is false there and true on Node 24, Node 22 and Bun. `"\u{1ee00}\u200c\u{1ee00}"` is therefore refused on Node 26 alone.

**`directoryFrom` takes time in proportion to the length of a sparse list, and reads the list as an empty directory.** `new Array(1e8)` has a length and no items. `posix.safeDirectoryFrom(new Array(1e8))` takes 3.4 seconds and
succeeds, and a list of the greatest length takes over a minute. `JSON.parse` cannot make such a list, so it does not come from a request body. A program has to build it.

## Start from the spike

Run `git apply docs/plans/2026-12-25-d01-defects-spike.patch`. The patch has the whole task: the changes to the code and to the public comments, the new tests, and the old tests that the rulings change. All checks pass with it. Read every line as a reviewer would,
against `docs/code-style.md` and `readable-functional-code`, and correct what falls short, the comments included. If you find nothing to change, say so in the handoff. That is a complete result.

## Input domain

| Function | Argument | A right value | Another kind of value |
| --- | --- | --- | --- |
| `uploadSegment`, `safeUploadSegment`, on every target and service | the name | a text | `NotText`, as today |
| `directoryFrom`, `safeDirectoryFrom`, on every target and service | the list | an array with an item at every index below its length. It may have other properties, such as the `index` that `text.match(pattern)` adds | `NotAList`. This is new for an array with a hole |

Outside the domain, as in 1.0: an array that runs code of its own when it is read, such as one behind a `Proxy`.

## Real inputs

- The escapes of `/` and `.` in two to six bytes, with the ASCII and the Arabic percent sign, in both letter cases. The spike refuses all the overlong ones.
- File names with a percentage before a word, such as `50%fat-milk.jpg` and `20%fee.pdf`. 1.0.0 accepts them, and so does the spike.
- Every code point `c` in the texts `c + U+200C + c` and `c + U+200D + c`, on Node 24.13.0, Node 26.6.0 and Bun 1.5.0. With the spike, Node 26 and Bun agree. Node 24 still differs
  for about 700 code points whose Unicode properties changed in version 17. The difference stays after this task, and the README will describe it as part of task P01.
- Arrays of 3, of 100 million and of 4,294,967,295 holes.

## Rulings

1. (Owner, 2026-12-25, decision 69) A list with a hole is refused as `NotAList`, in time that does not depend on the number of holes. 1.0.0 skipped the holes and counted them in the position of a later text.
2. (Owner, 2026-12-26) A property beside the items is ignored, as in 1.0.0, so `"a-b".match(/a|b/)` is still a list of one text. The check counts the indices that exist and compares the count with the length. An item that `Object.keys` does not show, because it
   is not enumerable, is an item.
3. (Coordinator) `directory`, which takes checked names and cannot fail, keeps skipping holes in this task, and no longer takes time for them. In task D02, `directory` starts to refuse them, with the failure
   that D02 adds. It ignores an added property and keeps an item that is not enumerable, as in 1.0.0.
4. (Owner, 2026-12-25) `%f8` to `%ff` are refused only where they start an overlong escape: `%f8` before `%80` to `%87`, `%fc` before `%80` to `%83`, and `%fe` and `%ff` before `%80` to `%8f`. To refuse them everywhere would also refuse `50%fat-milk.jpg`.
   Other malformed escapes, such as `%e1%af`, pass as in 1.0.0. A decoder that trusts the first byte reads no ASCII character in them.
5. (Coordinator) In `scriptBeforeJoiner`, write the end of the text as `(?![^])`. Change no other pattern in this task. The pattern for short Windows names and `shareThenRest` also end in a class, and 24 trial calls gave the same answers on Node 24.0.0 and 26.6.0. `emojiBeforeStyle` and `emojiBeforeJoiner` end in a property escape
   and `$`, which Node 26 matches correctly. Leave them, and keep the comment that says why.

## Tests to turn green

| File | Fails before | Asserts |
| --- | --- | --- |
| `test/facade/upload-overlong-escape.test.ts` | 5 of 5 | `uploadSegment` refuses each overlong escape of four to six bytes with `EscapedCharacter` |
| `test/facade/upload-astral-joiner.test.ts` | 1 of 3, on Node 26 only | Both joiners pass between two Arabic letters of two UTF-16 units, and need such a letter right beside them. A test with letters of one unit passes today |
| `test/facade/sparse-lists.test.ts` | 3 of 10 | `safeDirectoryFrom` refuses a list with one hole, a list of holes only, and a list with a hole and an added property, with `NotAList`. It reads a list without holes, whatever else the array has |
| `test/facade/upload-escapes.test.ts` | 1 of 4 | A sweep of 6,656 overlong escapes, of two to six bytes and of the forms that some decoders read after `%fe` and `%ff`, in both letter cases and with both percent signs. Every target refuses each one with `EscapedCharacter`. Characters that need their bytes pass as escapes, and so do names with a percentage and escapes that are broken in another way |
| `tools/gates/sparse-list-time.test.ts` | 1 of 1 | `safeDirectoryFrom` and `directory` answer for the longest list of holes within 5 seconds, in a child process |

The spike changes these existing tests because of the rulings:

| File | Tests | Change |
| --- | --- | --- |
| `test/domain/directory-from.test.ts` | "skips holes and counts them" and "counts holes in 200,000 slots", for three targets | A list with a hole is `NotAList` |
| `test/domain/win32-admission.test.ts` | "reports the first fault across holes" | The list is refused before its names are read |
| `test/facade/not-text.test.ts` | "refuses input of the wrong type" and "adapters refuse it with the same failure", for five services | The rows with a hole expect `NotAList` and no position |
| `tools/gates/win32-cost.fixtures.ts` | The workload "holes" | `directoryFrom` refuses the list, and `directory` skips the hole |

`test/domain/constructors.test.ts` has two new tests. `directory` ignores a property beside the names, and keeps a name that is not enumerable.

The coordinator made 26 deliberate changes to the spike, one at a time, and a test failed each time. Do not make them again. If you add or change a test, watch it fail first for the right reason, and name the failing assertion in the handoff.

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`, `README.md`, `CHANGELOG.md`, `docs`, `.github`, `bun.lock` or `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries. Do not change an assertion in the files under "Tests to turn green".
- Do not commit, do not use the network, and do not install anything in the project.
- Do not run the speed tests (`tools/gates/*cost*.test.ts`) or `bun run check`, which includes them. GitHub runs them.
- You may run, as often as you like: `node --test <files>`, `node_modules/.bin/tsc --noEmit -p <project>` for `.`, `test` and `tools/gates`, `node_modules/.bin/prettier --check .`,
  `node_modules/.bin/prettier --write <files>`, `node tools/gates/check-<name>.ts` for `vendor`, `layers`, `lint`, `gate-lint` and `recursion`, `bun run prose`, `bun run baseline`, and
  `git apply` of the spike.
- All tests but the speed tests: `node --test $(find tools/gates -name '*.test.ts' ! -name '*cost*') "test/**/*.test.ts"`. Run it once, at the end, and run nothing else at the same time.

## Done when

Your work is complete when every test under "Tests to turn green" passes, no existing test changed except those that the same section lists, the commands above exit 0 with at least 1,803 tests and none skipped, and the handoff
is written. If a command is denied, quote the denial in the handoff and do not get the same result another way. Then finish the work that does not need that command.

The handoff is your final message. It lists what you changed and why, and each command with its exit code. Work left to the coordinator goes under the heading "For the coordinator",
and is not a reason to write "Work incomplete". A question that this task leaves open goes there too, with what the code does now. Write those words only if you stopped early.

## For the coordinator

- Before the launch, check that the dependencies are in the worktree.
- Test each round on GitHub with `push-round.sh`, which adds a workflow for the branch, and record the run as the waiver of the check. Before the fix, the joiner test fails on Node 26 and passes in the job on Node 24.0.0. After the fix it has to pass in both.
- Say in the upload design that this task replaces the table of prefixes for rule 8.
- Changelog: a list with a hole is now refused, where 1.0.0 skipped the holes.
- `docs/contract.md` comes with task G02, and gets the row on lists then.
- Ask the owner before the Node 26 fault is reported to V8.
- Repeat the 26 changes on the final tree with `.superpowers/d01/mu.py`.

## Task review

Codex reviewed this task on 2026-12-26 (`my4qdke6-p88i5e`) and found eight things. The coordinator checked each one on a copy, and corrected the patch and the text above.

| Finding | Result |
| --- | --- |
| F1, a hole and an added property | Fixed. The two canceled in the count, and `safeDirectoryFrom` threw. The owner decided ruling 2 |
| F2, an item that is not enumerable | Fixed, with a test |
| F3, the scope of ruling 5 | The ruling now covers one pattern. The other two were compared on two versions of Node |
| F4, the test of the time | It now calls `safeDirectoryFrom` and `directory` |
| F5, gaps in the tests | Closed, one test or row for each gap |
| F6, comments and names | The public comments say what a hole gives. The predicate is `hasHole`. The design is under "For the coordinator" |
| F7, the runs on GitHub | Under "For the coordinator" |
| F8, removed assertions | Restored |
