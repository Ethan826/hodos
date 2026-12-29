# A05: a path service for each system, and file extensions

Approved by the owner on 2026-12-24. Terms: one Codex review of this task, then at most seven paid launches, of which two may be
corrections. Each round is tested on GitHub through a temporary branch, `probe/a05`. The owner reads the change to `src` before
the first paid review. The owner approves each of these separately: closing the session, the landing, and a push of `main`.

`AGENTS.md` names skills that are not in this worktree. Load the four below, and leave the rest, the prose review included, to the coordinator.

Read `AGENTS.md`, `docs/code-style.md`, `docs/architecture.md` and [the design](2026-12-24-a05-native-paths-design.md) first. Load the
skills `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`.

## Problem

A program that runs on Linux and Windows cannot take its path functions from its environment. It has to name `posix` or `win32`, or
branch on the system. It also has to paste an extension onto a name with a template string.

## Task

1. Add `NativePaths`, `posixPaths` and `win32Paths`, as the design describes.
2. Add `extension`, `safeExtension` and `withExtension` to every target and to `NativePaths`.
3. Export the new types that a caller needs to name: `NativePaths`, `NativeRoot`, `UnwritablePath`, `Extension` and
   `InvalidExtension`.

What `posix`, `win32` and `url` accept, refuse and write today does not change.

## Rulings (settled)

1. (Owner, 2026-12-24) Hodos provides a service for each system, which the environment supplies. Application code names no system.
2. (Owner, 2026-12-24) A native name must be valid on both systems.
3. (Owner, 2026-12-24) An extension has ASCII letters and digits only, and is added to a name that was already checked.
4. (Owner, 2026-12-22) A function that can fail throws and has a safe form. Failures have `code`, and hold no text of the caller
   except `.` and `..`.
5. (Owner, 2026-12-24) Writing a native path can fail, so its type says so. `NativePaths` has `safeRender`, which returns a
   `SafeResult`, and no function that writes a path and throws. This is an exception to ruling 4. A path is refused when its root is not one of the
   system's own, with `{ code: "InvalidRoot" }`.
6. (Coordinator) Use what exists: `windowsNameFault`, `refuseMatch`, `parseWith`, `renderWith`, and the `locate` and `respell` of each
   system's reader. State no rule on names, roots or spelling a second time.
7. (Coordinator) `Constructors` has 30 lines, which is the limit. The three new members go in an interface that it extends.
8. (Coordinator) `singleRoot` and both declarations of `RootedConstructors`, in Domain and in the facade, name the targets that they
   allow, `"posix" | "url"`, so that a native path does not get a constant root. `NativeTarget` stays `"posix" | "win32"`.
9. (Coordinator) `append` and `equals` each get a signature for `"native"`, so that TypeScript infers nested calls as it does for the others.
10. (Coordinator) `withExtension` seals a name without checking it again, as `toPosix` does. Its comment gives the reason in a few lines,
    and names the limit of 255 bytes that it can pass.
11. (Coordinator) Follow [code style](../code-style.md) for comments. The comment on `NativePaths` begins with what a caller does with it.
12. (Coordinator) "Native" can sound as if Hodos asks the system what it is. It never does. Both implementations are pure and give the same
    answers on every machine. The comment on `NativePaths` says so, and says that the program's setup chooses one.

## Input domain

Every text, including empty text and unpaired surrogates, and every path or name that the library made, also when it was made by the other
implementation. Values made with a cast stay outside the promise.

## Promises to test

| Promise | How the test shows it | A change that must make it fail |
| --- | --- | --- |
| For names that `win32.segment` accepts, each implementation writes what its concrete target writes, and reads it back with the same anchor, end, root and names | Roots: `/`, a drive, a share, and none. Relative paths with no name and with several | The separators are exchanged. A drive or a share is lost |
| An absolute path is written by the implementation that has its root, and refused by the other with the exact failure, also when its parts came from both | Each kind of root, with parts from each implementation, against exact texts | Either implementation writes every path. The refusal is thrown and not returned |
| What an implementation writes, its strict reader reads back as an equal path | Random paths with parts from both | The same, or a separator is wrong |
| A relative path is spelled for the implementation that writes it | A path of several names, read by one and written by the other | It is spelled for the one that read it |
| A native name is accepted exactly when `win32.segment` accepts it, with the same first failure | Through `segment`, `directoryFrom` and both readers of both implementations. `posixPaths` refuses `/NUL`, which `posix.parse` accepts | The POSIX rules are used in `posixPaths` |
| Each implementation refuses the absolute texts of the other | `/`, drive and share texts to both, strict and lenient, with a text of its own that it accepts | One `locate` serves both |
| The lenient readers accept the extra spellings of their own target and no others | A strict refusal and a lenient success for each spelling: repeated separators, the first `./`, a missing last separator, and on Windows `/` and a small drive letter. Still refused: a bare `C:`, `..`, and a backslash in a POSIX name | One respelling is left out. The respellings of the other system are used |
| `rootOf` gives each of the four kinds | Every field, and that the object is frozen, through both implementations | The slash is reported as a drive. The object can be changed |
| `NativePaths` has exactly the members of the design, with their exact types | Compiler fixtures for the members, both forms of `append`, `equals` and nested calls. It has no `root`, `drive` or `share`. `withExtension` refuses a plain string and a name of another target. `append` and `equals` refuse a native path beside one of each other target | One signature is loosened |
| One program, written against `NativePaths` alone, runs with both implementations | The exact text under each | One member of one implementation gives a wrong answer |
| Hodos never asks what system it is on | A check of the syntax tree that no file in `src` names `process`, `navigator` or a module of Node. If the lint or the layer gate already refuses these, show that and add nothing | `process.platform` is read, also when the answer stays the same |
| `append` is associative and has an identity, and `equals` is an equality that `append` respects, on native paths | The existing law suites. Paths with different drives, different shares, and `/` beside a drive are not equal | The root is left out of the comparison |
| `extension` accepts ASCII letters and digits only | Empty, mixed case, `é`, an emoji, half a surrogate pair, `.` and `_` at the start and later, each with its exact failure and index | `_` is accepted. The index is one too high |
| `extension` throws a plain `Error`, whose `cause` is the failure of `safeExtension` and whose message has only the code | The exact message. No text of the caller is in either | The text is added to the failure |
| `withExtension` gives exactly the name, a dot and the extension, and the result is a valid name of its target | Exact texts, with capitals and with two extensions in turn. Random accepted names, and neighbors of devices such as `COM0` and `NULL`. `segment` still refuses `NUL` first | The dot is left out. The extension is written in small letters |
| A bundle that uses one function of `posix`, such as `posix.parse`, contains nothing of the native module, and neither does one of the whole `posix` namespace | A text that only the native module has. The namespace already has the Windows name rules, through `uploadSegment`, and keeps them | `posix` uses a function of the native module |
| A bundle that uses `textOf` alone contains neither implementation | The same text | A mark `@__PURE__` on one of the two values is missing |

The implementer sees each test of new behavior fail before the code exists, and says so in the handoff. The coordinator makes the changes in the
last column, one at a time, on a copy.

**Attacks.** Both implementations meet every attack on names and on paths of their own system, with answers written by hand. Those can
differ from the answers of `posix`, because native names follow the Windows rules. Wire them into `attack-cases.ts`, the roles and
counts in `attack-readers.ts` and `attacks.test.ts`, and the checks of every anchor and end in `attack-context.test.ts`. `extension` gets a role
of its own, and its attacks are the names in the table.

## What else changes

- The four tests that list the public surface: `opacity.test.ts`, `attack-readers.ts` with its test of the roles, and two tests in
  `facade-types.test.ts`. In the trial no other existing test failed.
- The attack files, as above.
- The coordinator changes the pages: `docs/architecture.md`, `docs/research.md`, `README.md` and, with the owner's approval, `vision.md`.
  If a sentence in one of them is no longer true, say so in the handoff.

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`, `README.md`, `docs`,
  `bun.lock` or `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries, and no change to the lint or its limits.
- No test loses a case. Install nothing in the project, make no commit and use no network. The package test
  installs its own tarball offline in a temporary folder, which is allowed.
- Compare long lists to a boolean, never with `deepEqual`. Await every `fc.assert`: it returns a promise.

## Done when

The implementer's work is complete when the checks that they can run have passed and the handoff is written. What is left to the
coordinator (the runs on GitHub, the mutants) goes under the heading "For the coordinator". The final message has the words "Work
incomplete" only if the implementer stopped before their own work was done.

- `bun run check` passes on macOS with more than 1,507 tests and none skipped. The coordinator runs it on
  the four runners through a workflow that starts on a push to `probe/a05`.
- Each test of new behavior was seen to fail before the code existed.
- The handoff lists each file changed and why, each command with its exit code, and any question.

## Task review

Codex reviewed this task on 2026-12-24 (my1xbehd-uw03ls) and made 13 findings. The coordinator reproduced F1 and F2 on the trial. The owner
decided F1: ruling 5. The others are settled in the text above: F2, F7, F8, F9 and F11 in the table and under "Attacks", F3 in the design, F4 and F5 in the
rules, F6 and F13 under "Done when", F10 in ruling 8, and F12 as work of the coordinator.
