# A02: nested appends compile, and a Windows path tells its root

Status: draft of 2026-12-23 for [issue 8](https://github.com/Ethan826/hodos/issues/8). The owner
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
2. `win32.parse("abs", "file", "\\\\evil.example\\s\\x")` accepts a path on another computer. Opening
   it can send proof of a user's Windows login to that server. Nothing public tells such a path from
   one on a drive.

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
4. (Coordinator) Where a misuse is now error 2769 and not 2345, the number in `path-types.test.ts`
   changes. No line, misuse or corrected twin is removed.
5. (Coordinator) `src/domain/start.ts` keeps what a path starts at as data, beside the words that
   `render` and `equals` use. The constructor of the start writes both. `rootOf` returns that data and
   reads no text again.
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
7. (Coordinator) The names keep the spelling that they were given. The returned object is frozen.
8. (Coordinator) The comment on `rootOf` says what a drive and a share are, that opening a share
   contacts its server, that Windows ignores letter case in a server's name, and that a drive can
   lead to another computer, because Windows can give a share a letter. Each fact about Windows has a
   source that the coordinator has opened, given in the session by a ruling before the launch.
9. (Coordinator) `rootOf` reads no text. The table of A01 (`attack-readers.ts`) lists it with "no text".
10. (Coordinator) The README gains one short paragraph on `win32.rootOf`. The rest of the page waits for
    A03.

## Input domain

- Nested calls, for each target, with no stated type: `append(append(a, b), c)`,
  `append(append(append(root, a), b), c)`, `append(a, append(b, c))`, `equals(append(a, b), c)`,
  `equals(a, append(b, c))`, `equals(append(a, b), append(c, d))`, `render(append(append(root, a), b))`,
  and `pipe(root, append(a), append(b))`. The child at the end is a directory or a file.
- Generic callers, whose target is a type parameter, as the law tests are.
- `rootOf`: paths on a drive and on a share, below either after `append`, read by both readers or made
  by `drive` and `share`, and relative paths. The anchor's type is `"abs"`, `"rel"` or `Anchor`.
- Outside the promise: casts and untyped JavaScript.

## Promises to test

| Promise | A change that must make a test fail |
| --- | --- |
| Every nested call above compiles, and gives the exact type of path | The overloads of one target are taken out of `append`, and then of `equals` |
| The nested calls are equal at run time to the same joins in steps | `compose` drops the base's names |
| Two targets are refused by `append` and by `equals`, in both orders and nested | An overload takes any target as its child |
| An absolute child is refused, nested too | An overload takes any anchor for its child |
| A generic caller still compiles | The generic form is removed |
| `rootOf` names the server as it was written | The server is changed to small letters |
| `rootOf` still knows the share below it, after `append` and after reading | `compose` makes a new start |
| `rootOf` and the rendered text agree, for every root | The data holds another letter than the words |
| `rootOf` gives two cases for `"abs"`, one for `"rel"` and three for `Anchor` | The type for `"rel"` becomes `AbsoluteRoot` |
| `rootOf` refuses a POSIX or URL path at compile time | Its parameter takes any target |
| The result cannot be changed | The object is not frozen |
| A bundle of `win32.rootOf` holds no reader and no other target | `rootOf` calls the reader |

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
through a temporary branch that the owner approves, and runs one mutant for each row above.

## For the reviewer

You can read and not run. Look for an overload that accepts more than the generic form does, for a
root whose data and words can disagree, for a comment that says a drive is on this computer, and for a
type that is wider than the task says.
