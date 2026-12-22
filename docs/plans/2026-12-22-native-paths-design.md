# Windows paths, rendering and parsing: design

Status: approved by the owner on 2026-12-22, with all five recommendations.
The coordinator builds each step without paid launches, and the owner reads
the code of a step before its tests are written.

## Goal

Turn a path into text and text into a path, for POSIX and Windows. Today a
path cannot leave the library at all.

URL paths are the next slice. They need percent-encoding and an origin, and
nothing here blocks them.

## Already decided

These come from the twelve owner decisions and section 3 of
[research](../research.md). This design does not reopen them.

- A directory renders with exactly one separator at the end. The empty
  relative directory is `./` or `.\`. A file has none.
- There are two readers. The strict one accepts only what the renderer
  writes. The tolerant one accepts listed alternative spellings.
- Windows roots are a drive, `C:\`, or a share, `\\server\share\`. `C:foo`,
  `\foo`, `\\server` and `\\?\` paths are refused.
- `..` is refused everywhere. Nothing reads the file system or the current
  directory.
- A portable name is valid on both systems and converts to either. (Replaced
  on 2026-12-22 by `posix.fromWin32`; see step 3.)

## The API

```ts
import { append, posix, win32 } from "hodos-path"

posix.render(path)                         // "/srv/data.txt"
posix.parse("abs", "file", "/srv/data.txt")     // Result<Path, InvalidPath>
posix.parseLenient("rel", "dir", "src//lib")    // accepts src/lib/

const drive = win32.drive("C")                  // C:\
const share = win32.share("server", "docs")     // Result<Path, InvalidShare>
win32.render(append(drive, win32.file(name)))   // "C:\\data.txt"

const name = portable.segment("data.txt")       // Result<PortableSegment, ...>
portable.toPosix(name)                          // Segment<"posix">
portable.toWin32(name)                          // Segment<"win32">
```

`win32` has everything `posix` has, except `root`, because Windows has no
single root.

**The caller says what it expects.** `parse` takes the anchor and the endpoint
and returns exactly that type. Text that is absolute when a relative path was
asked for is an error. Without this, `parse` could return only "some path",
and `append` would refuse it.

**`win32.drive` cannot fail.** Its parameter is one of the 26 capital letters
as a type, so `win32.drive("CD")` does not compile. A drive that arrives as
text goes through `parse`.

## Rendering

| Path | `posix` | `win32` |
| --- | --- | --- |
| Empty relative directory | `./` | `.\` |
| Relative directory `a`, `b` | `a/b/` | `a\b\` |
| Relative file `a`, `b` | `a/b` | `a\b` |
| Root | `/` | `C:\` or `\\server\docs\` |
| Absolute file `a`, `b` | `/a/b` | `C:\a\b` |

`render` cannot fail. A relative POSIX file named `-rf` renders as `-rf`, and
a program may read that as an option. The README should say to pass paths
after `--`.

## Reading text

`parse(render(path))` gives the same path back, and `render(parse(text))`
gives the same text back.

What `parseLenient` accepts beyond that:

| Spelling | Example | Read as |
| --- | --- | --- |
| No separator at the end of a directory | `src/lib` | `src/lib/` |
| Repeated separators between names | `src//lib/` | `src/lib/` |
| A lone dot | `.` | `./` |
| `/` for `\`, on Windows | `C:/src/` | `C:\src\` |
| A small drive letter | `c:\src\` | `C:\src\` |
| `./` at the start (question 3) | `./src/lib/` | `src/lib/` |

It still refuses `..`, a dot between names, a separator at the end of a file,
and an empty text. It refuses `//` at the start of a POSIX path, because
POSIX lets a system give that its own meaning.

## Windows names

A Windows name refuses what research section 3 lists: both separators,
`< > : " | ? *`, control characters, a space or dot at the end, and the
device names, with or without an extension: `CON`, `PRN`, `AUX`, `NUL`,
`CONIN$`, `CONOUT$`, and `COM` and `LPT` followed by `1` to `9` or by `¹`,
`²` or `³`. `COM10` and `CONIFER` are fine. Case is kept, so `A` and `a` are
different names here, though most Windows disks treat them as one.

A server name is ASCII letters, digits, `.`, `-` and `_`. A share name
follows the rules for Windows names. The shares `pipe` and `mailslot` are
refused, by the owner's decision of 2026-12-22, because they are channels
between programs and hold no files.

## Errors

```ts
type InvalidPath =
  | { _tag: "InvalidRoot" }                        // C:foo, \foo, \\server
  | { _tag: "WrongAnchor"; expected: Anchor }
  | { _tag: "WrongEndpoint"; expected: Endpoint }
  | { _tag: "InvalidName"; position: number; reason: InvalidSegment }
```

`position` and `reason` mean what they mean in `directoryFrom`. An error holds
no input text.

Windows adds two reasons to `InvalidSegment`: `ReservedName`, and
`TrailingDotOrSpace` with an `index`.

## Where the code goes

- **Domain** gets the Windows rules, the root of a path, and portable names.
  A path must now remember which root it has, and `equals` compares it.
- **Format**, empty until now, gets the renderers and readers. They call the
  Domain rules and hold none of their own.
- **Facade** gets one module for each target.

## What I measured

A spike on 2026-12-22, with Bun's bundler and Node 26.6.0:

| Question | Result |
| --- | --- |
| Bundle of `posix.render` alone, with `posix` as an object | 1,101 bytes gzipped, and the parser comes along |
| The same, with `posix` as a module namespace | 412 bytes, with no parser and no name rules |
| Plain joining against `path.posix.join` | The same text in all 196 cases |
| `path.posix.join` with 200,000 names | Throws `RangeError`. Plain joining takes 4 ms |

Windows was compared later. What `win32.parseLenient` accepts, `path.win32`
normalizes to the same text.

## Questions for the owner

The owner accepted every recommendation on 2026-12-22.

1. **Should `posix` become a module namespace?** I recommend yes. Calls look
   the same, `posix.segment("a")`, and a bundle holds only the functions it
   uses. The object is a value that can be passed to a function, and so is a
   namespace, but passing either one whole defeats tree-shaking.
2. **Should rendering join text itself, without `node:path`?** I recommend
   yes, with `node:path` as the oracle in the tests. The architecture document
   says that renderers use Node, so this changes it. The library then runs in
   a browser, and long paths work.
3. **Should `parseLenient` accept `./` at the start?** I recommend yes.
   `./src/lib` is how people and tools write relative paths, and it has one
   meaning. The earlier decisions do not list it.
4. **Are the names right?** `win32` matches Node's `path.win32`; `windows`
   reads better. `parseLenient` could be `parseLoose` or `import`. I recommend
   `win32` and `parseLenient`.
5. **Should each target have its own error type?** I recommend yes, as
   `InvalidSegment<"posix">`. Otherwise a `switch` over the errors of a POSIX
   name must also handle `ReservedName`, which cannot happen there.

## Order of work

Each step lands alone and leaves the library usable.

| Step | Adds |
| --- | --- |
| 1 | `posix` as a namespace, `render`, `parse` and `parseLenient` for POSIX. Done on 2026-12-22 |
| 2 | `win32`: names, drives, shares, rendering and reading. Done on 2026-12-22 |
| 3 | `posix.fromWin32`, in place of portable names. Done on 2026-12-22 |

## How it will be tested

- Both round trips, over every short path and with generated ones.
- Rendering against `node:path`, for POSIX and Windows, on any machine.
- Windows names against a list of device names written apart from the rules.
- Every row of the tables above, and every refusal, by its exact error.
- Joining rendered paths agrees with rendering joined paths.
- Bundles of `render` alone, of `parse` alone, and of one target.
- Broken versions of each rule, one at a time, under the memory limit.
