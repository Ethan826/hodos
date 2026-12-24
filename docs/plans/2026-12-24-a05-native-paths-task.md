# A05: a path service for each system, and file extensions

Approved by the owner on 2026-12-24. Terms: one Codex review of this task, then at most seven paid launches, of which two may be
corrections. Each round is tested on GitHub through a temporary branch, `probe/a05`. The owner reads the change to `src` before
the first paid review. The owner approves each of these separately: closing the session, the landing, and a push of `main`.

Read `AGENTS.md`, `docs/code-style.md`, `docs/architecture.md` and [the design](2026-12-24-a05-native-paths-design.md) first. Load the
skills `readable-functional-code` (with its `typescript.md`), `test-first`, `exact-and-total` and `decision-core-architecture`.

## Problem

A program that runs on Linux and Windows cannot take its path functions from its environment. It has to name `posix` or `win32`, or
branch on the system. It also has to paste an extension onto a name with a template string.

## Task

1. Add `NativePaths`, `posixPaths` and `win32Paths`, as the design describes.
2. Add `extension`, `safeExtension` and `withExtension` to every target and to `NativePaths`.
3. Export the new types that a caller needs to name: `NativePaths`, `NativeRoot`, `Extension` and `InvalidExtension`.

What `posix`, `win32` and `url` accept, refuse and write today does not change.

## Rulings (settled)

1. (Owner, 2026-12-24) Hodos provides a service for each system, which the environment supplies. Application code names no system.
2. (Owner, 2026-12-24) A native name must be valid on both systems.
3. (Owner, 2026-12-24) An extension has ASCII letters and digits only, and is added to a name that was already checked.
4. (Owner, 2026-12-22) A function that can fail throws and has a safe form. Failures have `code`, and hold no text of the caller
   except `.` and `..`.
5. (Coordinator) An absolute native path is spelled for its root. A relative one is spelled for the implementation that writes it.
6. (Coordinator) Use what exists: `windowsNameFault`, `refuseMatch`, `parseWith`, `renderWith`, and the `locate` and `respell` of each
   system's reader. State no rule on names, roots or spelling a second time.
7. (Coordinator) `Constructors` has 30 lines, which is the limit. The three new members go in an interface that it extends.
8. (Coordinator) `singleRoot` and `RootedConstructors` name the targets that they allow, `"posix" | "url"`, so that a native path
   does not get a constant root.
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

| Promise | A change that must make a test fail |
| --- | --- |
| Each implementation writes and reads what its concrete target does, for `/`, a drive, a share and a relative path | The separators are exchanged. The drive or the share is lost |
| An absolute path has the same text whichever implementation writes it, also when its parts came from both | Each implementation always writes its own separator |
| A relative path is spelled for the implementation that writes it | It is spelled for the one that read it |
| A native name is accepted exactly when `win32.segment` accepts it, with the same failure | The POSIX rules are used in `posixPaths` |
| Each implementation refuses the absolute texts of the other | One `locate` serves both |
| The lenient readers accept the extra spellings of their target and no others | The respellings of the other system are used |
| `rootOf` gives each of the four kinds, frozen | The slash is reported as a drive, or the object can be changed |
| Every member of `NativePaths` has its exact type, and native paths combine with no other target | `append(posix.root, posixPaths.empty)` compiles |
| One program, written against `NativePaths` alone, runs with both implementations | A member is missing from one of them |
| Both implementations give the same answers on every system | An implementation reads `process.platform`. The tests run both on macOS, Linux and Windows |
| The laws of `append` and `equals` hold for native paths. `posixPaths.parse("abs", "dir", "/")` and a drive are not equal | The root is left out of the comparison |
| `extension` accepts letters and digits only, with the exact failure and index | `.` or `_` is accepted. The index counts characters and not units |
| A checked name with an extension is a valid name of its target, for every device name with and without spaces, and for random names | `withExtension` takes an unchecked text. The dot is left out |
| A bundle that uses only `posix` does not contain the Windows rules because of this change | `posix` imports the native module |
| A bundle of `posixPaths` and one of `win32Paths` contain what they need. Record in the handoff what each one contains of the other system | A mark `@__PURE__` is missing |

The attacks of `test/facade` must also run through both implementations. The readers there list every function that reads text.

## What else changes

- The four tests that list the public surface: `opacity.test.ts`, `attack-readers.ts` with its test of the roles, and two tests in
  `facade-types.test.ts`. In the trial no other existing test failed.
- `docs/architecture.md`, where a sentence is no longer true, such as the one that lists the targets. Have its prose follow the page's style.
- `README.md` and `docs/research.md` are the coordinator's. Do not change them.

## Rules

- Do not change `tools/vendor`, `.claude/skills`, `AGENTS.md`, `architecture.layers.json`, `vision.md`, `README.md`, `docs/research.md`,
  `docs/plans`, `bun.lock` or `package.json`.
- No casts, non-null assertions, suppression comments, skipped tests or new allowlist entries, and no change to the lint or its limits.
- No test loses a case. Install nothing, make no commit and use no network.
- Compare long lists to a boolean, never with `deepEqual`. Await every `fc.assert`: it returns a promise.

## Done when

The implementer's work is complete when the checks that they can run have passed and the handoff is written. What is left to the
coordinator (the runs on GitHub, the mutants) goes under the heading "For the coordinator". The final message has the words "Work
incomplete" only if the implementer stopped before their own work was done.

- `bun run check` passes on macOS with more than 1,507 tests and none skipped. The coordinator runs it on the four runners.
- Each new test was seen to fail before the code existed, or after the change named in the table.
- The handoff lists each file changed and why, each command with its exit code, and any question.

## For the reviewer of this task

Try to make these two statements of the design false. Give a name, a root or a sequence of calls.

1. Mixing `posixPaths` and `win32Paths` cannot give a wrong path.
2. `withExtension` cannot give a name that its target refuses.
