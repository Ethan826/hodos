# P05: URL paths as text

Status: approved by the owner on 2026-12-22, and revised that day after task
review mxzerjbu-bzdnz2.

Read `AGENTS.md`, `docs/architecture.md`, and "Later decisions" in
`docs/research.md` first, then the [P04 task](2026-12-22-p04-windows-task.md)
and its [record](2026-12-22-p04-session-record.md). Load the skills
`readable-functional-code` (with its `typescript.md`), `test-first`,
`exact-and-total` and `decision-core-architecture` from `.claude/skills`, and
follow the first one in full. Its TSDoc gate is not part of this task; write
TSDoc, and the reviewer reads it. The skills mention `gate-integrity` and
`effect-v4`, which are not in the repository. The rules and tables of this task
stand in for them.

## Problem

Hodos makes, writes and reads POSIX and Windows paths. It makes the path part
of a URL and compares it, and cannot write or read it. This is the last of the
three targets of the first release.

The shared reader and renderer, `src/format/parse.ts` and
`src/format/render.ts`, are for native targets. They write a name as it is, and
they hold the words `"dir"` and `"file"`. A URL needs each name encoded and
decoded, and has the words `"trailingSlash"` and `"noTrailingSlash"`.

The coordinator wrote a draft on 2026-12-22, outside Tarlatan. It was never
committed or reviewed, and it was written for an older reader. This task does
not use it. Two facts about it matter here, both from runs with Node 26.6.0:

- It checked a whole name with one pattern of the form `^(?:a|b|...)*$`. On a
  name of 16,000,000 letters the pattern throws
  `RangeError: Maximum call stack size exceeded`, and so did both readers. At
  8,000,000 it does not. Its tests stopped at 1,000,000 characters, and the
  cost tests stop near 4,000,000 units.
- Its guards for bad UTF-8 did not assert that a reader returns. When a rule
  was loosened, `decodeURIComponent` threw `URIError` and the test crashed.

## Task

1. Add `url.render`, `url.parse` and `url.parseLenient` under the rulings
   below.
2. Write a failing test first for each behavior. Look for an input that breaks
   each promise, and not only for one that keeps it.
3. For each promise, propose one mutant or more in `docs/p05-audit.md`: the
   file, the exact text to replace, the replacement, and the test that should
   fail. Do not run them. The coordinator runs them before each review, one at
   a time under limits, and records apart: failed an assertion, crashed, ran
   out of time, ran out of memory, survived. Only the first shows that a test
   guards a promise. Each weaker version in the table below gets a mutant of
   its own, or the audit says why one is not possible. The reviewer raises every
   other result as a finding, the correction repairs the guard, and the
   coordinator runs that mutant again. The session does not close as finished
   while one is left (F10).
4. Do the cleanup of ruling 14.

## The API

```ts
url.render(path)                                       // "/api/caf%C3%A9"
url.parse("abs", "noTrailingSlash", "/api/caf%C3%A9")
url.parseLenient("abs", "noTrailingSlash", "/api/caf%c3%a9")
```

They have the shapes of the functions of `posix` and `win32`. The rest of `url`
does not change.

## Rulings (settled)

Rulings 1 to 8 are decisions of the owner of 2026-12-22. The record of the
first seven left the repository with the draft's design, so they are restated
here.

1. `render` puts each name through `encodeURIComponent`, once, and joins them
   with `/`. The root is `/`, and the empty relative path is `./`. So `x:y` is
   `x%3Ay`, and a relative path is never read as a scheme.
2. `parse` accepts exactly what `render` writes. An escape that `render` would
   not write is refused: `%41` for `A`, and `%c3` in small letters.
3. A text is split at each `/` first. Then each name is decoded once, and then
   checked by the rules of `url.segment`. So `%2F`, `%5C` and `%2E%2E` are
   never accepted, and `%252F` is the name `%2F`.
4. `parseLenient` also accepts small letters in an escape, an escape that is
   not needed, a character that a URL allows in a path as it is, and one `./`
   at the start. The characters allowed as they are, beside those that `render`
   leaves alone, are `$ & + , ; = : @`. It adds no slash at the end and joins
   none, because `/docs` and `/docs/` can be different pages.
5. A space, a letter such as `é`, `?`, `#` and every other character outside
   ruling 4 must be escaped, for both readers. A `+` is a plus sign and not a
   space.
6. `InvalidPath<"url">` gains one case,
   `{ _tag: "InvalidEncoding", position }`, and the other targets do not see
   it. It covers a broken escape (`%G1`), bytes that are not UTF-8 (`%C0%AF`),
   and a spelling that the reader does not accept. `position` counts the names
   from 0. It does not hold the text.
7. `//` at the start is an `InvalidRoot`, because a browser reads
   `//evil.example/x` as another server. Hodos does not join a path to a
   server. The README shows how to assign an absolute path to the `pathname` of
   a standard `URL`, and says that a relative one gains a `/` there.
8. Where a decoded name is refused as an `InvalidName`, each `index` counts
   UTF-16 units of the decoded name, as `url.segment` would report it. In
   `%C3%A9%2F` it is 1. The TSDoc says so.
9. Coordinator: `parseLenient` drops one `./` if something other than `/`
   follows it, and does nothing else to the whole text. `./` alone is the empty
   relative path. `././` loses one and is then the empty relative path, as
   `posix.parseLenient` and `win32.parseLenient` read it. `././a` loses one, and
   is refused for the other. `.//a` keeps its dot, and is refused for the name
   `.` at 0. Test all four, with both ends (F2). Positions count the names that
   are left, so `./a/%` fails at 1. The step is not idempotent on a refused text
   such as `././a`. This is a stated exception to `exact-and-total`, because
   dropping every `./` would accept more than ruling 4 does. What must be
   idempotent is a successful reading followed by `render` (F3).
10. Coordinator: a text with several faults gets the first of `InvalidRoot`,
    `WrongAnchor`, `WrongEndpoint`, then the first bad name in order. Within a
    name, `InvalidEncoding` comes before the faults of `url.segment`. A name
    with no characters is an `EmptySegment`, and an empty text is refused as
    `posix.parse` refuses it. So `parse` gives `InvalidEncoding` for `%2e%2e`,
    and `parseLenient` gives `DotSegment`.
11. Coordinator: no reader throws, for a name of any length that the input
    domain allows. Do not catch an exception to get this. Decide that a name can
    be decoded before calling `decodeURIComponent`, by the table "Well-formed
    UTF-8" below, with a check whose stack does not grow with the name.
12. Coordinator: the three targets share one reader and one renderer, and each
    supplies its words for the two ends and its way to read and write a name. A
    bundle of one holds nothing of another. The behavior of POSIX and Windows
    does not change, and their assertions stay as they are, except where a type
    or a helper changed its shape.
13. Coordinator: every guard for bundles, types and the public surface stays
    and grows to cover this. These files may change for it, and stay as exact:
    `facade-types`, `path-types`, `win32-types` and `tree-shaking` in
    `tools/gates`, and `opacity` and `fixtures` in `test/facade`. POSIX and URL
    share `/` and `./`, so those two texts cannot tell them apart. Each needs
    another marker. Every marker checked for absence is in a `keeps` list,
    which a test now enforces.
14. Coordinator, carried from P04: `src/format/win32-lenient.ts` and
    `test/facade/posix-text.test.ts` end with an extra blank line, as
    `src/domain/segments.ts` did before P04. Remove both. Add a gate test that
    lists every `.ts` and `.js` file of `src`, `test` and `tools/gates` itself,
    and refuses a blank line at the end of a file and two blank lines together.
    It fails on an empty list, and has fixtures that fail for each of the three
    folders, an ordinary gate file such as `inventory.ts` included. The two
    files are the only breaches on 2026-12-22. The existing lints and what they
    scan do not change (F11).
15. Coordinator: `docs/p05-audit.md` lists promises, inputs, guards and
    mutants. It does not say which mutants ran or what they gave. The
    coordinator's rulings and the session record hold that. In P04 the audit
    was out of date at two reviews because it held both.
16. Coordinator: `docs/research.md` and `vision.md` are not in scope. Correct
    `README.md`, which says that URL text is still to come, and
    `docs/architecture.md`. The README keeps its one TypeScript block and its
    output; another example is marked `js`. List in the audit each sentence of
    the two files out of scope that these rulings replace.
17. Coordinator: a helper that does what an Effect function does takes its name
    and behavior, with a test against Effect's. TSDoc of everything the facade
    exports states behavior and cites no ruling, finding or task.
18. Coordinator: if a question comes up, answer it by the stricter reading,
    finish the task, and put the question in the handoff under "Questions".
    Report the work as incomplete only when it cannot be finished.
19. Coordinator: a test that starts a child process tells its endings apart, and
    its message names the one it got: a result, a failed assertion, another
    exception, a signal, the time limit. A mutant is killed only by a failed
    assertion in the child or by a failed growth limit in the parent. Today
    `posix-cost` and `win32-cost` assert only that the exit code is 0, so a
    crash looks like a failed assertion. Write this once, and use it in those
    two and in the new tests. Their workloads and limits do not change (F6).

## Well-formed UTF-8

From table 3-7 of the Unicode Standard, version 17.0, section 3.9. Bytes are
hexadecimal. In a URL each is one escape, with digits in either case for
`parseLenient` (F1).

| Characters | First | Second | Third | Fourth |
| --- | --- | --- | --- | --- |
| U+0000 to U+007F | 00 to 7F | | | |
| U+0080 to U+07FF | C2 to DF | 80 to BF | | |
| U+0800 to U+0FFF | E0 | A0 to BF | 80 to BF | |
| U+1000 to U+CFFF | E1 to EC | 80 to BF | 80 to BF | |
| U+D000 to U+D7FF | ED | 80 to 9F | 80 to BF | |
| U+E000 to U+FFFF | EE to EF | 80 to BF | 80 to BF | |
| U+10000 to U+3FFFF | F0 | 90 to BF | 80 to BF | 80 to BF |
| U+40000 to U+FFFFF | F1 to F3 | 80 to BF | 80 to BF | 80 to BF |
| U+100000 to U+10FFFF | F4 | 80 to 8F | 80 to BF | 80 to BF |

The coordinator checked that `TextEncoder` writes each of the 1,112,064
characters inside this table, and that the table allows exactly that many
sequences.

## Input domain

Any string, unpaired surrogates and very long texts included. As in P03 and
P04, there is no promise for forged values, for a text longer than JavaScript
can hold, which rendering can make by encoding, or for running out of memory.

Query, fragment, server and scheme are not in this task. A text that holds `?`
or `#` is refused.

## Promises to test

| Promise | A weaker version that must fail |
| --- | --- |
| Each kind of URL path renders as a text written by hand: empty, root, both ends, relative and absolute, `A?B#C`, `x:y`, `100% done`, `%2F`, an emoji, both Unicode forms of `é` | `encodeURI`; names not encoded; the whole text encoded; a name encoded twice; a name that is normalized |
| `parse(render(path))` is `path`, seen through the names and ends and not through `equals`, for names from all of Unicode; `render(parse(text))` is `text` | A reader and a renderer that agree on a wrong spelling; a reader that repairs one |
| Different paths render as different texts | An escape that two names share |
| `parse` accepts the whole grammar and nothing else, with the exact failure in the order of ruling 10, against a grammar written apart that works on pieces and not on the text | One that takes `%41` or `%c3`; one that decodes before it splits; one that decodes twice; two rules swapped |
| `parseLenient` accepts and refuses what rulings 4, 5 and 9 say, with the exact failure, against rules written apart | One that joins slashes or adds one; one that makes a root of `.//a`; one that reads `+` as a space; one that takes `é`, `?` or a space; one that is strict |
| Every text that `parse` accepts, `parseLenient` reads as the same path. What a lenient reading renders, `parse` reads as the same path | A result that is not canonical |
| Every sequence of bytes that is not UTF-8 is refused: too long in two, three and four bytes, halves of surrogate pairs, past U+10FFFF, cut short, cut short by a plain letter or by another first byte, a later byte alone. Test the edge of each range of the table above on both sides, with both readers. Keep three questions apart: whether the bytes are UTF-8, by `TextDecoder` with `fatal` and `ignoreBOM` set, since without the second it drops a U+FEFF at the start; whether the decoded name is legal; and whether the spelling is the one `render` writes (F5) | Each range one step too wide, and one step too narrow |
| No public function throws, within the input domain. Each guard asserts that the call returns, so that a throw fails an assertion and does not crash the test | A check whose stack grows with the name. Read names of 16,777,216 plain letters and of 5,592,405 encoded `é`, with a good end and with a bad one, in a fresh process |
| An encoded `/`, `\`, NUL, control or dot name is refused at the right place, by both readers | A name checked before it is decoded; an index that counts the text |
| `position` is the place of the name, for a bad escape and for a bad name, after a dropped `./` too | A position that is always 0, or that counts the dot |
| The standard `URL` keeps a rendered absolute path as it is when it is assigned to `pathname`, and keeps the origin. A rendered relative path, resolved against `https://example.test/base/`, gives that origin, then `base`, then the same decoded names and the same end, where `./` gives `/base/` itself (F7). Where `parseLenient` accepts an absolute text, `URL` finds the same names | A name that `URL` changes, such as an unescaped `\`. `URL` resolves an encoded `..`, so this row does not guard its refusal |
| `append` then `render` joins the two texts, where `./` adds nothing | A slash lost or doubled |
| POSIX and Windows give what they gave before | A word for an end, or an encoder, that leaks into a native target |
| Time and memory grow in line with the names plus the UTF-16 units, at sizes that double, each function measured by itself (F8). `render`: many names, one long plain name, one long name that is all encoded. Each reader, on texts it accepts: the same three, and for `parseLenient` one long name of needless escapes. Each reader, on texts it refuses: long runs of `%`, of `/`, of `.`, of a sequence cut short, and a fault at the very end | A pattern that backtracks; a text built again for each name |
| Types: a wrong word for an end, a POSIX or Windows path given to `url.render` and the reverse do not compile. Each reader gives its exact type. The failures of each target are compared with a union written out in the test, field by field, and not with the alias `InvalidPath`, so that a wrong change to the alias fails. Only `url` has `InvalidEncoding` (F9) | One union of failures for all; an end typed as `string` |
| A bundle of `url.render` holds no reader, decoder or name rule. One of `url.parse` holds no lenient step. No native bundle holds an encoder, a decoder, `InvalidEncoding` or a URL word, and no URL bundle holds a native one | One table for all targets; a decoder that the shared reader imports |

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`,
  `architecture.layers.json`, `vision.md`, `docs/research.md`, `docs/plans`,
  `bun.lock`, or `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new
  allowlist entries.
- Never compare or print a long value with `deepEqual`. Compare it to a
  boolean.
- A test that reads millions of characters runs in its own process, so that the
  whole suite does not hold them at once.
- Install nothing and make no commit.

## Done when

- `bun run check` passes. It runs 616 tests before this session.
- `docs/p05-audit.md` has a row for each promise with the inputs tried, the
  guard and the proposed mutants.
- The audit argues each of these from the code, and not from the tests: the
  decoder's check accepts exactly the table above; `decodeURIComponent` cannot
  throw after it, or `encodeURIComponent` on an admitted name; `parse` inverts
  `render`; `render` gives different texts for different paths; `render` of an
  appended path joins the two texts; the stack does not grow with a text; time
  and memory are linear (F4).
- The handoff lists each file changed and why, each command with its exit code,
  what was not examined, and any question.

## For the reviewer

The coordinator wrote this task and runs the mutants. Do not take its word, or
the audit's, for anything that you can check. Read every file that this session
changes, whole.

After the review the coordinator runs the check in the worktree and in a fresh
export. Closing, landing and pushing come back to the owner.

F-numbers are findings of task review mxzerjbu-bzdnz2. All 11 were accepted.
None needed a decision of the owner.
