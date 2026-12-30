# P03: audit the core helpers and POSIX text, as implemented

Status: approved by the owner on 2026-12-22, and revised that day after task
review mxz5uufq-cug9vl.

Read `AGENTS.md`, `docs/architecture.md`, and "Later decisions" in
`docs/research.md` first. Load the skills `readable-functional-code` (with its
`typescript.md`), `test-first`, `exact-and-total` and
`decision-core-architecture` from `.claude/skills`, and follow the first one in
full, with two limits (F2). Its TSDoc gate needs TypeScript 7 and is not part
of this task, by the owner's decision; write TSDoc, and the reviewer reads it.
The skills mention `gate-integrity` and `effect-v4`, which are not in the
repository. The rules and tables of this task stand in for them.

## Problem

The code named here was written on 2026-12-22 by the coordinator, outside
Tarlatan. The coordinator also wrote its tests and chose the ways to break it.
No independent reviewer has read it. The one part of that day's work that did
get a review, the lint for the gate tests, had three real defects that its
tests had missed.

Part A is on `main`. Part B was on `main`, and the owner had it taken out. It
is in the worktree when the session opens, uncommitted, exactly as it was
written.

| Part | Holds | Files |
| --- | --- | --- |
| A | `directoryFrom`; `Option`, `Result` and `flow`; the type lambda, type classes and instances; tree-shaking | in `src/domain`: `flow`, `holes`, `invalid-text`, `option`, `result`, `segment-rules`, `segment`, `segments`, `type-lambda`, `type-classes`, and the three `*-instances`. In `test/facade`: `directory-from`, `effect-names`, `instances`, `laws`, and the older suites that guard the same code, `admission`, `constructors`, `append`, `append-laws`, `equality`, `opacity` and `fixtures` (F7). `tools/gates/tree-shaking.test.ts` and `path-types.test.ts` |
| B | `posix` and `url` as module namespaces; `posix.render`, `posix.parse`, `posix.parseLenient` | every file with an uncommitted change |

The coordinator has put part B in the worktree, checked each file against the
original, and installed the pinned dependencies there (F1).

## Task

Treat every claim about this code as unproven, those in its comments and tests
included.

1. Audit parts A and B against the rulings and the promises below. For each
   promise, look for an input that breaks it before you read its tests.
2. Audit the tests. For each promise, name the test that would fail if the code
   broke it, and watch it fail against a mutant before you credit it (F10).
   Where there is none, or it would crash and not fail an assertion, add or
   correct a test. Any test file may be changed for this.
3. Correct each defect with the smallest change. Write the failing test first,
   and show in the handoff that it failed.
4. If you find no defect in a file, leave the file as it is. Do not rewrite code
   that is correct, and do not change a name in the public API.

An audit that finds nothing is a valid result, if the handoff shows what was
tried.

## Input domain

- Any JavaScript string may reach `segment`, `directoryFrom`, `parse` and
  `parseLenient`, unpaired surrogates and very long texts included.
- An ordinary array of texts may have holes and may be 200,000 long. Holes are
  skipped, and a position still counts them.
- Both targets' names are in scope, as decoded text for `url`, and so are their
  constructors and `directoryFrom` (F7).
- Owner, 2026-12-22: a text longer than JavaScript can hold, and running out of
  memory, are outside the promises (F5). `render` of 600 names of 1 MiB each
  throws `RangeError: Invalid string length`, and that is accepted.
- Values made with a cast, `any` or reflection, and arrays altered to get
  around their type, are outside the promises.
- Windows paths and URL text are not in this task. Later sessions cover them.

## Rulings (settled)

Rulings 1 to 8 are decisions of the owner of 2026-12-22. The record of 5 to 8
left the repository with part B, so they are restated here.

1. `directoryFrom` gives only the first failure, as `{ position, reason }`. The
   text is left out.
2. Absence in the core is an `Option`. `undefined` is read in one place,
   `fromNullishOr`.
3. An internal helper that does what an Effect function does has its name and
   behavior, and a test compares the two.
4. The type lambda follows Effect's encoding, with no module augmentation. The
   instances are internal. A bundle holds only what it imports.
5. `posix` and `url` are module namespaces.
6. `render` joins text itself, without `node:path`. Tests use `node:path` as a
   reference. `docs/architecture.md` still says that renderers use Node, so
   correct that sentence.
7. `parse(anchor, endpoint, text)` accepts exactly what `render` writes. The
   caller states the anchor and endpoint, and gets that type back.
8. `parseLenient` does this, and nothing more (F3): it leaves one separator
   where there are more after a name or a dot, drops one `./` from the start if
   something follows it, gives a directory its separator at the end if that is
   missing, and reads the result as `parse` does. So `src//` is `src/`, `.//a`
   is `a`, and `.//`, `././` and `./.` are the empty directory. `././a`, `a/./`,
   `./../a`, `//` at the start and an empty text are refused.
9. Coordinator: the empty relative directory is written `./`. Every other
   directory ends in one separator, and a file in none.
10. Coordinator: the errors of a reader are `InvalidRoot`, `WrongAnchor` and
    `WrongEndpoint`, each with what was expected where that applies, and
    `InvalidName` with `position` and `reason`. None holds the input text. The
    `.` or `..` in the reason `DotSegment` is a fixed word and stays (F4).
11. Owner, 2026-12-22: a text with several faults gets the first of these (F4):
    `InvalidRoot`, `WrongAnchor`, `WrongEndpoint`, then the first bad name.
    Within a name the order is empty, dot, unpaired surrogate, forbidden
    character. For `parseLenient` a position counts the names after separators
    are joined, so in `a//../b` the `..` is at 1.
12. Coordinator: correct lines 54 to 60 of `docs/architecture.md` too. They call
    `posix` a value made by one call, and it is now a namespace. The handoff
    lists the sentences of `docs/research.md` that these rulings replace. Do not
    edit that file (F6).
13. Coordinator: the promise about bundles is for Bun's bundler, with the
    `package.json` of this repository. A function brings what it calls (F9).

## Promises to test

Each guard must tell the promise from the weaker version beside it (F8).

| Promise | A weaker version that must fail |
| --- | --- |
| `parse(render(path))` is `path`, with the same tags and names in order, for all four kinds of path | A renderer that drops the root of a path with no names |
| Each kind of path renders as a text written by hand in the test | A renderer and a reader that agree on a wrong spelling |
| `render(parse(text))` is `text` for every accepted text | A reader that repairs a spelling and says nothing |
| `parse` accepts every text of the grammar | A reader that refuses valid texts, which meets the row above |
| `parse` refuses every other text, in the order of ruling 11 | A reader that accepts `/./` as the root; one that refuses it with the wrong tag or position |
| `parseLenient` accepts what ruling 8 says | A reader that accepts only canonical text |
| `parseLenient` refuses the rest | One that resolves `..` as Node does; one that removes `./` and makes a relative text absolute |
| Reading the text that a lenient reading renders gives the same path | A reader whose result is not canonical |
| Different paths render as different texts | A renderer that writes a file and a directory alike |
| Rendering `append(base, child)` equals joining the two texts, where `./` adds nothing, and equals `path.posix.join` where neither is empty | A join that leaves `./` in the middle |
| No public function throws, within the input domain | A long array spread into a call; a decoder or a pattern that throws |
| Time and memory grow in line with the number of names plus the number of UTF-16 units | A copy of the list for each name; a pattern that backtracks on one long name. Compare sizes that double; one long run proves nothing |
| `segment` keeps an accepted text exactly and reports the first offending unit | A rule that normalizes; an index one off |
| `directoryFrom` gives the first failure only, counts holes, and leaves the caller's array alone | One that gives the last; one that closes holes first; one that freezes the array |
| Each helper agrees with Effect's, on both sides of each type, and calls a callback only when Effect does | A `fromNullishOr` that drops `0`; an `onNone` that runs for a present value |
| Each instance obeys every law of its type class and agrees with an independent meaning | An action that does nothing; a monoid that keeps its first operand |
| The type lambda infers its instance, and no module is augmented | A `Kind` that is `never` |
| The public exports, their types and the types that the readers give are exact | A reader typed as any path |
| A bundle of one function holds no rules or readers that it does not call | A change that is shown to leave unwanted code in the output. Removing `sideEffects` may not be enough |

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`,
  `architecture.layers.json`, `vision.md`, `docs/research.md`, `docs/plans`,
  `bun.lock`, or the dependencies in `package.json`.
- Keep every existing assertion, unless it is wrong. If one is wrong, say so in
  the handoff with the input and both results.
- No casts, non-null assertions, suppression comments, skipped tests or new
  allowlist entries.
- Run mutants in a copy under `$TMPDIR`, one at a time, through the runner
  below, which limits time and memory. Four mutants at once crashed the owner's
  computer on 2026-12-22. If the sandbox does not let the runner read memory,
  it says so and stops. Then run no mutants, and say so in the handoff.
- Never compare or print a long value with `deepEqual`.
- Report each mutant as one of: failed an assertion, crashed, ran out of time,
  ran out of memory, survived. Only the first shows that a test guards a
  promise.
- Install nothing and make no commit.

### The runner

Save this as `$TMPDIR/limited.mjs`. Link the `node_modules` of the worktree into
the copy, and run it there: `node $TMPDIR/limited.mjs node --test <files>`.

```js
import { execFileSync, spawn } from "node:child_process"

const seconds = 30
const mebibytes = 1536
const resident = group => {
  const rows = execFileSync("ps", ["-axo", "pgid=,rss="], { encoding: "utf8" })
  const sizes = rows.trim().split("\n").map(row => row.trim().split(/\s+/))
  return sizes.reduce((sum, [id, size]) =>
    Number(id) === group ? sum + Number(size) / 1024 : sum, 0)
}
resident(process.pid)
const [command, ...rest] = process.argv.slice(2)
const child = spawn(command, rest, { detached: true, stdio: "inherit" })
const stop = reason => {
  console.log("LIMIT: " + reason)
  process.kill(-child.pid, "SIGKILL")
}
const clock = setTimeout(stop, seconds * 1000, "time")
const watch = setInterval(() => {
  if (resident(child.pid) > mebibytes) stop("memory")
}, 100)
child.on("exit", code => {
  clearTimeout(clock)
  clearInterval(watch)
  console.log("EXIT: " + String(code))
})
```

## Done when

- `bun run check` passes. It ran 385 tests on this code before the session.
- The handoff has a row for each promise: what was tried, on which inputs, the
  test that guards it, the mutant that the test was seen to fail on, and the
  result.
- The handoff lists each defect with the input that shows it, each file changed
  and why, and each command with its exit code.
- It says what was not examined.

The reviewer reads parts A and B whole, and not only the changes of this
session. The coordinator adds no findings of its own to the reviewer's brief.
After the review the coordinator runs the check in the worktree and in a fresh
export. Closing, landing and pushing come back to the owner.

F-numbers are findings of task review mxz5uufq-cug9vl.
