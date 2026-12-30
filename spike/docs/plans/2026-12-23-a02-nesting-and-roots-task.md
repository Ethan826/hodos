# A02: nested appends compile, and a Windows path tells its root

Approved by the owner on 2026-12-23, for [issue 8](https://github.com/Ethan826/hodos/issues/8). The owner
agreed to the split of the public API into this task and A03. Terms: one Codex task review, then
at most five paid launches and one correction. The owner reads the change to `src` before the first
paid review.

Read `AGENTS.md`, `docs/code-style.md` and `docs/architecture.md` first. Load the skills
`readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total`,
`public-api-argument-shape` if it is there, and `decision-core-architecture` from `.claude/skills`.

## Problem

1. `append(append(a, b), c)` and `equals(append(a, b), c)` do not compile, for any target. TypeScript
   6.0.3 takes `Target`, all three, where it should take the target of the argument. Nothing is wrong
   at run time. No test writes the nested call.
2. `win32.parse("abs", "file", "\\\\evil.example\\s\\x")` accepts a path on a share, which a
   server offers, and the server can be another computer. When Windows opens it, it tries to sign in
   there as the current user. Nothing public tells such a path from one on a drive.

## Task

Make the nested calls compile. Add `win32.rootOf`. Nothing that compiles or runs today changes.

## Evidence

- The coordinator tried one overload for each target, on `append` and on `equals`, on commit 7f52bb4.
  Every form in "Input domain" then compiled for POSIX, Windows and URL paths. Two targets, and an
  absolute child, were still refused, on the same lines.
- `NoInfer` on the result, another order of the overloads, and a type parameter for the base's end
  did not help.
- In the trial a refused call is reported as error 2769, "No overload matches this call", with the
  old message below it, in place of 2345. Rows of `tools/gates/path-types.test.ts` state the number.
- A trial of `rootOf` compiled and passed the gates on 2026-12-22. Its idea is ruling 5.

## Rulings

1. (Owner, 2026-12-22) 1.0 has a public function that tells a Windows drive from a share, and gives
   the server of a share. It is `win32.rootOf`, and its field is `kind`.
2. (Owner, 2026-12-23) The nested calls are fixed before 1.0, in this task.
3. (Coordinator) `append` and `equals` each get one overload for each target, before the generic
   form. The generic form stays, for a caller whose target is a type parameter, and stays last, so that
   TypeScript shows its message. The implementer may find a form with fewer signatures, if every
   promise below holds.
4. (Coordinator) Where the compiler now reports a misuse with other codes, `path-types.test.ts` states the
   new ones, seen in a run. That includes rows with 2353 or with more than one code. Every misuse, its
   line and its corrected twin stay. `path-types.test.ts` and `tree-shaking.test.ts` are near the limit of
   250 lines and may be split, without losing an assertion (F10).
5. (Coordinator) What a path starts at is one value, stored once in `Start`, and the words that `render`
   and `equals` use are computed from it by one function in `src/domain/start.ts`. No constructor of a
   start gives words and data apart, so they cannot disagree. The type of the stored value depends on the
   target and the anchor, so an absolute Windows start with the root of a relative path does not
   compile. `rootOf` returns that value and reads no text (F2). The words stay as they are, so
   what `render` writes and what `equals` answers does not change.
6. (Coordinator) The types are:

   ```ts
   type AbsoluteRoot =
     | { readonly kind: "drive"; readonly letter: DriveLetter }
     | { readonly kind: "share"; readonly server: string; readonly share: string }
   interface NoRoot { readonly kind: "relative" }
   win32.rootOf: <A extends Anchor>(
     path: Path<"win32", A, Endpoint<"win32">>,
   ) => WindowsRoot<A>
   ```

   `WindowsRoot<"abs">` is `AbsoluteRoot`, `WindowsRoot<"rel">` is `NoRoot`, and `WindowsRoot<Anchor>`
   is all three. The facade exports the three types.
7. (Coordinator) The server and the share keep the spelling that they were given. A drive's letter is the
   capital letter that Hodos stores, also when `parseLenient` read `c:/docs`. `equals` still
   compares servers and shares with their letter case. The returned object is frozen (F3).
8. (Coordinator) `rootOf` looks at the text of a path and does not ask Windows. Its comment and the README
   say what a drive and a share are, and these facts, each with its source, which the coordinator opened on
   2026-12-23 (F1, F4):
   - A server's name can be a NetBIOS name, a DNS name or an address
     (<https://learn.microsoft.com/en-us/dotnet/standard/io/file-path-formats>). It can also be this
     computer, as in `\\localhost\C$`.
   - "When a Windows system attempts to connect to an SMB resource it will automatically attempt to
     authenticate and send credential information for the current user to the remote system"
     (<https://attack.mitre.org/techniques/T1187/>). SMB is the protocol of Windows shares.
   - DNS names are "case insensitive" (<https://www.rfc-editor.org/rfc/rfc4343>). Compare a DNS name
     without its letter case. Do not say this of every server name.
   - Windows can give a share a drive letter: a program can "redirect a local device to the network
     resource", with a name such as `F:`
     (<https://learn.microsoft.com/en-us/windows/win32/api/winnetwk/nf-winnetwk-wnetaddconnection2w>). So
     `kind: "drive"` does not mean that the files are on this computer.
9. (Coordinator) The table of A01 (`attack-readers.ts`) lists it with "no text".
10. (Coordinator) The README gains one short paragraph on `win32.rootOf`. The rest of the page waits for
    A03.
11. (Coordinator) `facade-types.test.ts` lists the three new types and states the signature of
    `win32.rootOf` independently. `opacity.test.ts` lists `rootOf` among the names of `win32` (F9).
    The variance gate and the misuses of `Start` in `win32-types.test.ts` keep every guarantee.

## Input domain

- Nested calls, for each target, with no stated type: `append(append(a, b), c)`,
  `append(append(append(root, a), b), c)`, `append(a, append(b, c))`, `equals(append(a, b), c)`,
  `equals(a, append(b, c))`, `equals(append(a, b), append(c, d))`, `render(append(append(root, a), b))`,
  and `pipe(root, append(a), append(b))`. The child at the end is a directory or a file.
- Each of these with every target, an absolute and a relative base, and both ends of the last child. The
  results have no stated type, and a test compares each inferred type exactly (F5).
- Generic callers, whose target is a type parameter, as the law tests are: `append` in both call styles,
  `equals`, calls with stated type arguments, and the functions passed as values.
- Refused, plain and nested: each of the six orders of two targets, an absolute child, a file as the
  base, also a nested call that ends in a file, and a path whose target is a union.
- `rootOf`: all 26 drives, and shares with server and share names in mixed letter case. The root alone and
  paths below it, files and directories, made by `drive` and `share`, after one `append` and after two, and
  read by both readers, with `c:/docs` and `//Server/Docs/a` for the lenient one. Relative paths. The
  anchor's type is `"abs"`, `"rel"` or `Anchor` (F7).
- Outside the promise: casts and untyped JavaScript.

## Promises to test

Each change is made alone. It must reach the test that is meant to fail, and that test must fail by an
assertion, or by the compiler's report where the test asks for one (F8). The implementer proves every
new test by test-first, or by such a change where the behavior exists already. The coordinator then runs
all of these again as separate evidence.

| Promise | Changes that must each make a test fail |
| --- | --- |
| Every nested call compiles | The overload of one target is taken out: three for `append`, three for `equals` |
| Each result has its exact type | An overload gives `Anchor` for the start, or `Endpoint<T>` for the end |
| Nested calls give the right path | `compose` drops the base's names, or puts the child's first. The tests state the names and the text by hand, with different names in each part, and do not only compare with the same join in steps (F6) |
| `equals` on nested calls answers both ways | `equals` always gives `true`, or always `false` |
| Two targets are refused | An overload of `append` takes any target as its child. An overload of `equals` takes any target on its right |
| An absolute child, and a file as the base, are refused | An overload takes any anchor for its child. An overload takes any end for its base |
| A generic caller still compiles | The generic form of `append` is taken out, the curried form is, or the generic form of `equals` is |
| `rootOf` tells the root as it was written | The server is changed to small letters, the share is, `kind` is swapped, the letter is another, or a relative path gives a drive |
| The root survives joining and reading | `compose` starts at another drive. A reader makes the start from another letter or server |
| The words follow the root | The function of ruling 5 leaves out the share, or writes the server in small letters: `render` or `equals` fails |
| The type of the root is exact | `WindowsRoot<"rel">` becomes `AbsoluteRoot`. `WindowsRoot<"abs">` gains `NoRoot`. A field is not `readonly`. `letter` is `string` |
| `rootOf` refuses other targets at compile time | Its parameter takes any target. POSIX and URL each have a misuse with a Windows twin that compiles |
| The result cannot be changed | The object of a drive, of a share, or of a relative path is not frozen |
| A bundle of `win32.rootOf` holds no reader and no other target | `rootOf` calls the Windows reader. `rootOf` mentions the POSIX root |

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`,
  `docs/research.md`, `docs/plans`, `bun.lock` or `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries.
- No test loses a case.
- Install nothing, make no commit and use no network.

## Done when

The implementer's work is complete when `bun run check` passes on macOS, with 859 tests or more and
none skipped, and the handoff is written. What is left to the coordinator (the runs on the runners and
the mutants) goes under the heading "For the coordinator". The final message has the words "Work
incomplete" only if the implementer stopped before their own work was done. The handoff lists each file
changed and why, each command with its exit code, how each new test was seen to fail, and any question.

The coordinator then runs the tree on the four runners of `check.yml` and on both of `check:windows`,
through a temporary branch that the owner approves, and runs every change of the table.

## For the reviewer

You can read and not run. Look for an overload that accepts more than the generic form does, for a
root whose data and words can disagree, for a comment that says a drive is on this computer, and for a
type that is wider than the task says.

## Task review

Codex reviewed this task on 5171825 (my0kubzy-sueztp) with ten findings, F10 minor and the others major.
All are settled above, where each is named.
