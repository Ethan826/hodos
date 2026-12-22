# P04: Windows paths, ported from an unreviewed draft

Status: approved by the owner on 2026-12-22.

Read `AGENTS.md`, `docs/architecture.md`, and "Later decisions" in
`docs/research.md` first, then the two P03 tasks and their
[record](2026-12-22-p03-session-record.md) in this directory. Load the skills
`readable-functional-code` (with its `typescript.md`), `test-first`,
`exact-and-total` and `decision-core-architecture` from `.claude/skills`, and
follow the first one in full. Its TSDoc gate is not part of this task; write
TSDoc, and the reviewer reads it.

## Problem

Hodos makes, writes and reads POSIX paths. It cannot do so for Windows.

The coordinator wrote a Windows version on 2026-12-22, outside Tarlatan, with
its own tests. No independent reviewer read it, and the owner had it taken out.
It is in history at commit `b567c08`. Read it with
`git show b567c08:<path>` and `git diff 84a0af5 b567c08`.

It does not fit the code as it is now. The P03 audit changed how names are
checked and how bundles are kept small, and the draft conflicts with it in
nine files of `src`.

Treat the draft as a proposal by an author whose POSIX code had three defects
that the author's own tests had missed. The rulings below decide what is right,
not the draft.

## Task

1. Port the draft onto the code as it is now. Keep what P03 corrected: a bundle
   of one target holds no rules of another, and a native absence is read only
   in `fromNullishOr`.
2. Audit every promise below as you go, as P03 did. Look for an input that
   breaks a promise before you read the draft's test for it.
3. Write or port the tests. Write a failing test first for anything that the
   draft gets wrong.
4. For each promise, propose one mutant or more: the file, the exact text to
   replace, the replacement, and the test that should fail. Your sandbox does
   not let you measure memory, so do not run them. The coordinator runs them
   before the review, one at a time under limits, and records every result,
   survivors included.
5. Do the four cleanups under ruling 14.

## The API

```ts
win32.segment(text)   win32.directory(names)   win32.directoryFrom(texts)
win32.file(name)      win32.empty              win32.render(path)
win32.drive("C")      win32.share("server", "docs")
win32.parse(anchor, endpoint, text)
win32.parseLenient(anchor, endpoint, text)
posix.fromWin32(path)
```

`win32` is a module namespace, as `posix` is. It has no `root`. The facade also
exports the types `DriveLetter`, `InvalidShare`, `NativeTarget` and
`RootedConstructors`.

## Rulings (settled)

Rulings 1 to 9 are decisions of the owner of 2026-12-22. Their record left the
repository with the draft, so they are restated here.

1. The target is named `win32`, as in Node.
2. A path on Windows starts at a drive, `C:\`, or a share, `\\server\docs\`. A
   path holds its root, and `equals` compares it. Everything else that starts
   with a separator or with a letter and a colon is refused: `C:docs`, `C:`,
   `\docs`, `\\server`, and every path that starts with `\\?\` or `\\.\`.
3. `win32.drive` takes one capital letter as a type, and cannot fail.
4. `win32.share` returns a `Result`. A server is one ASCII letter or digit,
   then any number of ASCII letters, digits, `.`, `-` and `_`. A share follows
   the rules for names, and `pipe` and `mailslot` are refused in any case, as
   `ReservedName`.
5. A Windows name refuses `<`, `>`, `:`, `"`, `/`, `\`, `|`, `?`, `*`, U+0000 to
   U+001F, and dots or spaces at its end. It refuses the names of devices in
   any case, alone or before a dot, with or without spaces before that dot:
   `CON`, `PRN`, `AUX`, `NUL`, `CONIN$`, `CONOUT$`, and `COM` and `LPT` with one
   of `1` to `9`, `¹`, `²` and `³`. `COM0`, `COM10` and `CONIFER` are
   allowed.
6. The case of a name, a server and a share is kept. Paths that differ in case
   are different.
7. `win32.parse` accepts exactly what `win32.render` writes, with `\` only and a
   capital drive letter.
8. The types of failures take the target. `InvalidSegment<"win32">` adds
   `TrailingDotOrSpace`, with the `index` where the dots and spaces begin, and
   `ReservedName`. Code for POSIX names does not see them.
9. `posix.fromWin32` converts a relative Windows path with the same names, and
   cannot fail, because every valid Windows name is a valid POSIX name. An
   absolute path does not compile. There is no `PortableSegment`.
10. Coordinator: `win32.parseLenient` does this, in this order, and nothing
    more. It turns `/` into `\`. It leaves one `\` where there are more after
    another character. It drops one `.\` from the start if something follows
    it, unless that is a letter and a colon. It makes a small drive letter
    before `:\` a capital. It gives a directory its `\` at the end if that is
    missing, unless the text is only a letter and a colon. It then reads as
    `win32.parse` does. So `.\C:\` is refused, and never becomes a drive.
11. Coordinator: a text with several faults gets the first of these, as in P03:
    `InvalidRoot`, `WrongAnchor`, `WrongEndpoint`, then the first bad name. A
    root of the shape `\\server\share\` whose server or share is not valid is an
    `InvalidRoot`. Within a name the order is empty, dot, unpaired surrogate,
    forbidden character, dots or spaces at the end, device name.
12. Coordinator: POSIX and Windows share one renderer and one reader, and each
    supplies its roots, rules and spellings, if a bundle of one still holds
    nothing of the other. The POSIX behavior that P03 audited does not change,
    and its assertions stay as they are, except where a type or a helper
    changed its shape.
13. Coordinator: `docs/research.md` and `vision.md` are not in scope. The
    handoff lists the sentences there that these rulings replace. Correct
    `docs/architecture.md` and `README.md`.
14. Coordinator, the cleanups carried from P03: in `docs/p03-audit.md`, name the
    sessions at lines 351 and 364 by their roles, and say in the section on
    review corrections that session mxz72zqm-kwscmp made them and that no list
    of its commands was kept. Remove the blank line at the end of
    `src/domain/segments.ts`. In `src/domain/path.ts`, put the private symbol
    after the types.
15. Coordinator: if a question comes up, answer it by the stricter reading,
    finish the task, and put the question in the handoff under "Questions".
    Report the work as incomplete only when it cannot be finished.

## Input domain

As in P03: any string, ordinary arrays that may have holes and 200,000
elements, and no promise for forged values, for a text longer than JavaScript
can hold, or for running out of memory. URL text is not in this task. Nothing
here is checked on a Windows computer, and the handoff says so.

## Promises to test

| Promise | A weaker version that must fail |
| --- | --- |
| Each kind of Windows path renders as a text written by hand, for a drive and a share | A renderer and a reader that agree on a wrong spelling |
| `parse(render(path))` is `path`, and `render(parse(text))` is `text` | A root lost by `append`; a reader that repairs a spelling |
| `win32.parse` accepts the whole grammar and nothing else, with the exact failure | One that takes `C:` for a drive; one that takes a small letter |
| `win32.parseLenient` does what ruling 10 says | One that turns `C:` into `C:\`, `.\C:\` into a drive, or `.\\server\docs` into a share; one that is strict |
| Where the lenient reader accepts a text, `path.win32.normalize` finds the same path | One that resolves `..` |
| Every device name is refused in every case and spelling, against a list written apart from the rules | A rule that misses `¹`, `nul .txt` or `COM1.tar.gz`; one that refuses `COM10` |
| Dots and spaces at the end are refused at the index where they begin | One that reports the last of them |
| Paths on different roots are different, and `append` keeps the root | An `equals` that compares only names |
| Every law that P03 tests holds on Windows, from a drive and from a share | The weaker versions of P03 |
| Every name that Windows allows, POSIX allows. Test each UTF-16 unit alone and beside a letter, and short texts of the special characters | A POSIX rule that refuses one more character |
| `fromWin32` keeps the names, their order and the end, and converting a joined path joins the converted paths | One that reverses, or drops a name |
| No public function throws, and cost grows in line with the names plus the UTF-16 units | A pattern that backtracks on many dots, spaces or separators |
| Types: a drive that is not a capital letter, `win32.root`, a POSIX path given to `win32.render`, and an absolute path given to `fromWin32` do not compile. Each target sees only its own failures | A parameter typed as `string`; one union of failures for all |
| A bundle of `win32.render`, `win32.drive`, `posix.fromWin32` or any POSIX or URL function holds no Windows name rule, and a Windows function holds no pattern of another target | One table of rules for all targets |

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`,
  `architecture.layers.json`, `vision.md`, `docs/research.md`, `docs/plans`,
  `bun.lock`, or the dependencies in `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new
  allowlist entries.
- Never compare or print a long value with `deepEqual`.
- Install nothing and make no commit.

## Done when

- `bun run check` passes. It runs 415 tests before this session.
- `docs/p04-audit.md` has a row for each promise with the inputs tried, the
  guard and the proposed mutants, and it lists each place where the result
  differs in behavior from the draft at `b567c08`, and why.
- The handoff lists each file changed and why, each command with its exit code,
  what was not examined, and any question.

## For the reviewer

The coordinator wrote the draft and this task, and runs the mutants. Do not take
its word, the draft's or the audit's for anything that you can check. Read every
file that this session changes, whole.

After the review the coordinator runs the check in the worktree and in a fresh
export. Closing, landing and pushing come back to the owner.
