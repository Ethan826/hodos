# A05 design: a path service for each system, and file extensions

The owner approved both parts for 1.0 on 2026-12-24. The coordinator built them on a copy of 3d791e9 the same day, and this
page describes that trial.

## Why

Decision 11 in [research](../research.md) takes Effect Platform as the model for the boundary with the system. Effect has one
`Path` service and supplies an implementation of it. Hodos has nothing like it. A program that runs on Linux and Windows must
name `posix` or `win32` in its own code, or branch on the system, because `isWindows ? win32 : posix` gives a value whose
functions cannot be combined. The decision "No platform adapters" of 2026-12-22 dropped the service, for the reason that Hodos
needs no path function of Node. That is true, and it does not answer what a caller's code should depend on.

## The service

`NativePaths` is an interface. `posixPaths` and `win32Paths` are two values that implement it. A program takes a `NativePaths` as
an argument or from its environment, and its setup supplies one of the two. Hodos never detects the system.

```ts
export interface NativePaths extends Constructors<"native"> {
  readonly parse: ThrowingReader<"native">;
  readonly safeParse: SafeReader<"native">;
  readonly parseLenient: ThrowingReader<"native">;
  readonly safeParseLenient: SafeReader<"native">;
  readonly safeRender: (
    path: AnyPath<"native">,
  ) => SafeResult<string, UnwritablePath>;
  readonly rootOf: <A extends Anchor>(
    path: Path<"native", A, Endpoint<"native">>,
  ) => NativeRoot<A>;
}
```

`"native"` is a fourth target. Its paths do not combine with those of `posix`, `win32` or `url`, which the compiler checks.
`NativeTarget` keeps its meaning, `"posix" | "win32"`.

| Question | Answer |
| --- | --- |
| Which names are allowed? | Those of `win32.segment`, on both systems, because each is valid on POSIX too. `a:b` is refused on Linux. |
| Which roots? | `posixPaths` reads `/`. `win32Paths` reads a drive or a share. Each refuses the absolute texts of the other. |
| Which paths can be written? | A relative path, by both. An absolute one only by the implementation that has its kind of root. For any other, `safeRender` gives `{ code: "InvalidRoot" }`. |
| What does `rootOf` give? | `{ kind: "slash" }`, a drive, a share, or `{ kind: "relative" }`. |

Both implementations have the same types, so a program that supplies both can mix their paths, and the compiler will not notice.
`append` keeps the root of the first path. If `posixPaths` wrote a path that starts at `C:\`, POSIX would take the text for a relative
name. So `safeRender` refuses it. What an implementation writes, its strict reader reads back as an equal path.

Writing can therefore fail, and the type says so. `NativePaths` has no throwing `render`, although other functions that can fail have a
throwing form. In the owner's words on 2026-12-24: "If computation can fail, even if rare, it's a partial function. This is why
JSON.stringify is a huge footgun." A caller expects writing to succeed, and would not learn from a throwing form that it can fail.
`posix.render`, `win32.render` and `url.render` do not change. Their types admit only paths of their own target.

## Extensions

`` segment(`${username}.json`) `` pastes a filename together from strings. Instead, check the name, then add the extension:

```ts
const json = paths.extension("json");
const file = pipe(username, paths.segment, paths.withExtension(json), paths.file);
```

`posix`, `win32`, `url`, `posixPaths` and `win32Paths` each have three new functions.

- `extension(text)` accepts one or more ASCII letters and digits, and throws on anything else. `safeExtension` returns the result.
  The failure is `{ code: "EmptyExtension" }`, or `{ code: "ForbiddenCharacter", index }` with the index of the first refused
  character in UTF-16 units. For `tar.gz`, add `tar` and then `gz`.
- `withExtension(extension)` takes a checked name and gives the name with a dot and the extension added. It cannot fail.
  It has only the form for a pipe.

`withExtension` cannot fail because the result breaks no rule of any target. Take a name `n` that a target accepts and an extension
`e`. The text `n.e` is not empty, and it is not `.` or `..`, since it ends in a letter or a digit. For the same reason it does not end in
a dot or a space. It has no character that `n`, a dot and `e` do not have, and it breaks no surrogate pair. The last rule is the one on Windows
devices. The pattern matches a device name, then spaces, then a dot or the end. `n.e` contains a dot, so a match ends at its first dot.
If that dot is in `n`, the pattern matches `n` too. If not, `n` is a device name and perhaps spaces. In both cases
`win32.segment` had refused `n`.

[Research](../research.md), under "Candidate API", warns that a suffix can turn a valid name into a device. The proof shows that this cannot happen here,
because the name was checked before the suffix was added. No name of 495,696 tried on `posix`, `win32` and `url`, with five
extensions each, was refused afterward.

The result is a valid name by the rules of `segment`. It may not pass `uploadSegment`, also when the first name did: 255 letters and
`.txt` make 259 bytes, and the limit there is 255. The comment on `withExtension` must say so.

## What was tried

The copy was changed on 2026-12-24 for the owner's decision that writing returns a result.

- `src` passes the compiler, the lint, the layer gate and the recursion audit. It has no cast.
- Four existing tests fail, all of them lists of the public surface. The rest of `test` passes, and so do the gates on bundles,
  types and the package that were run. The whole check was not run.
- With random names that Windows accepts, each implementation writes the text that `posix.render` or `win32.render` writes, and
  reads it back.
- A path whose parts came from both is written by the implementation that has its root, and refused by the other.
- `process.platform === "win32" ? win32Paths : posixPaths` compiles.

The trial has no comments fit to publish, no rows for bundles, and no run on Windows.

## Left out

- A constructor for a drive, a share or the root on `NativePaths`. A program reads its folder with `parse`.
- Effect layers. They belong to the adapter after 1.0. Until then a program writes `Layer.succeed(Paths, posixPaths)`.
- Conversion between native paths and those of `posix` or `win32`. `posix.fromWin32` stays as it is.
