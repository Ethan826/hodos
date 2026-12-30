# Hodos

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/artwork/the-roadmaker-dark.png">
  <img src="docs/artwork/the-roadmaker.png" width="100%" alt="The Roadmaker: a small roadmaker in a red cap sets a stone in a winding path while a crow waits on a milestone.">
</picture>

Hodos is a TypeScript library that builds and reads file paths and URL paths,
and checks every name that goes into them.

## The problem

Suppose a user chooses the name of an uploaded file. Node's
[`path.join`](https://nodejs.org/api/path.html#pathjoinpaths) puts it in the
upload folder, and then lets each `..` go up one level:

```ts
import { posix } from "node:path"

console.log(posix.join("/srv/uploads", "../../etc/passwd"))
```

```text
/etc/passwd
```

The result is a string like any other, and nothing in it shows that it left the
folder. This mistake is called [path
traversal](https://cwe.mitre.org/data/definitions/22.html), and [unpacking an
archive](https://security.snyk.io/research/zip-slip-vulnerability) can go wrong
in the same way.

With Hodos, a text has to pass a check before it can be part of a path:

```ts
import { append, posix } from "./src/facade/index.ts"

const uploads = posix.parse("abs", "dir", "/srv/uploads/")

for (const name of ["report.pdf", "../../etc/passwd"]) {
  const result = posix.safeSegment(name)
  if (result.success) {
    console.log(posix.render(append(uploads, posix.file(result.data))))
  } else {
    console.log("refused:", result.error.code)
  }
}
```

```text
/srv/uploads/report.pdf
refused: ForbiddenCharacter
```

The forbidden character is the `/`, because `safeSegment` reads one name and
not a path. A name also cannot be `.` or `..`, so appending never goes up.

The types catch other mistakes before the program runs. None of these compile:

- appending to a file, since only a directory can hold something
- appending an absolute path, such as `/etc/`, to another path
- appending a Windows path to a Linux path
- appending a plain string.

Use Hodos when names come from users or archives, or when one program handles
paths for several systems. Stay with `node:path` if you need to go up with `..`
or to resolve a path against the current directory. Hodos does neither.

## Status and installation

Hodos is in development and has no release yet. The package will be called
`hodos-path`. **Do not install it from npm today**: version 0.0.0 there is an
empty placeholder that holds the name.

To try it, clone the repository. The library has no dependencies, and Node 24
or later runs its TypeScript as it is. Save an example from this page as
`try.ts` in the top folder:

```sh
git clone https://github.com/Ethan826/hodos.git
cd hodos
node try.ts
```

One more function is planned for 1.0. `uploadSegment` will be a stricter check
for file names from strangers. Optional entry points for
[Effect](https://effect.website), [fp-ts](https://github.com/gcanti/fp-ts) and
[neverthrow](https://github.com/supermacro/neverthrow) are planned for the
release after it.

## Reading and writing

`parse` reads the text of a whole path, and `render` writes one. You tell
`parse` where the path should start (`"abs"` for absolute, `"rel"` for
relative) and what it should end at (`"dir"` or `"file"`). Both answers become
part of the path's type.

Every function that can refuse a text has two forms. The plain one throws. The
`safe` one returns `{ success: true, data }` or `{ success: false, error }`, as
[Zod's `safeParse`](https://zod.dev/basics) does.

| Throws | Returns a result | Reads |
| --- | --- | --- |
| `parse` | `safeParse` | a path, spelled exactly as `render` writes it |
| `parseLenient` | `safeParseLenient` | a path, with a few other spellings |
| `segment` | `safeSegment` | one name |
| `directoryFrom` | `safeDirectoryFrom` | a list of names, as a relative directory |
| `win32.share` | `win32.safeShare` | a Windows server and share |

An error says what was wrong, and where:

```ts
import { posix } from "./src/facade/index.ts"

const result = posix.safeParse("rel", "file", "photos/../../secret.txt")
if (!result.success) console.log(result.error)

try {
  posix.parse("rel", "file", "photos/../../secret.txt")
} catch (error) {
  if (error instanceof Error) console.log(error.message)
}
```

```text
{
  code: 'InvalidName',
  position: 1,
  reason: { code: 'DotSegment', text: '..' }
}
Hodos refused the input: InvalidName, DotSegment
```

`position` counts the names from 0. The thrown `Error` has the same object as
its `cause`. Neither holds the text you passed in, apart from a `.` or `..`,
because names can be private and errors often end up in logs.

## POSIX paths

[POSIX](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap03.html)
is the standard behind paths on Linux and macOS, such as `/srv/data.txt`. A
name may contain any character except `/` and NUL, the character with code
zero. Hodos also refuses an empty name, `.` and `..`, and half of a surrogate
pair (the two units in which JavaScript stores a character such as an emoji).

`posix.render` ends a directory with `/`, and `posix.parse` expects that.
`posix.parseLenient` also accepts `src//lib`, `./src`, and a directory with no
`/` at the end.

A name can start with a dash. `posix.parseLenient` reads `./-rf` as `-rf`,
which a command such as `rm` can take for an option. Put `--` before the paths
when the command supports it.

## Windows paths

`win32` has the same functions for Windows, and they work on any system. An
absolute path starts in one of two places. `C:\docs\` starts at a drive, which
`win32.drive("C")` makes. `\\server\docs\` starts at a share, a folder that
a computer offers on the network, which `win32.share("server", "docs")`
makes. Hodos refuses [`C:docs` and
`\docs`](https://learn.microsoft.com/en-us/dotnet/standard/io/file-path-formats),
whose meaning depends on the current directory or drive.

The difference between a drive and a share matters when a path comes from
outside. When Windows opens a share, it can [send proof of the user's
login](https://attack.mitre.org/techniques/T1187) to that server.
`win32.rootOf` tells you where a path starts, so check it first:

```ts
import { win32 } from "./src/facade/index.ts"

const texts = [
  String.raw`C:\docs\plan.txt`,
  String.raw`\\evil.example\docs\plan.txt`,
]

for (const text of texts) {
  const root = win32.rootOf(win32.parse("abs", "file", text))
  console.log(root.kind === "share"
    ? `share on ${root.server}` : `drive ${root.letter}`)
}
```

```text
drive C
share on evil.example
```

A drive is not always on this computer, because Windows can [give a share a
drive letter](https://learn.microsoft.com/en-us/windows/win32/api/winnetwk/nf-winnetwk-wnetaddconnection2w).
A share is not always on another one: `\\localhost\C$` is on this computer.
`rootOf` keeps the spelling of the server and the share, and `equals` treats
names that differ in letter case as different. [DNS names ignore letter
case](https://www.rfc-editor.org/rfc/rfc4343), so ignore it when you compare
two DNS names.

`win32.parse` expects backslashes and a capital drive letter.
`win32.parseLenient` also reads `c:/docs` as the directory `C:\docs\`.

### Why some names are refused

Some names that are ordinary on Linux do something else on Windows. This is
what happened when we created files with them on Windows Server 2025 and on
Windows 11 on ARM:

| Name | From .NET | From Node |
| --- | --- | --- |
| `a:b` | made a file called `a` | made a file called `a` |
| `a.` | made a file called `a` | made `a.` |
| `NUL` | reported success and made nothing | made `NUL` |
| `a?b` | refused | refused |
| `NUL.txt` | made `NUL.txt` | made `NUL.txt` |

The colon starts the name of a
[stream](https://learn.microsoft.com/en-us/windows/win32/fileio/file-streams),
a second set of contents inside the file `a`. `NUL` is the name of a device and
not of a file. `NUL.txt` worked on both versions, but Hodos refuses it
with `CON`, `COM1` and the other device names, because [Microsoft
says](https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file) not
to use them and that `NUL.txt` is equivalent to `NUL`.

Hodos also refuses `pipe`, `mailslot` and `IPC$` as the name of a share. They
lead to channels for messages between programs, and not to folders.

### One path for both systems

Every name that Hodos accepts for Windows is valid on POSIX too. Build a
relative path with `win32`, and `posix.fromWin32` converts it without failing:

```ts
import { append, posix, win32 } from "./src/facade/index.ts"

const logo = append(
  win32.directoryFrom(["assets", "images"]),
  win32.file(win32.segment("logo.png")),
)
console.log(win32.render(logo))
console.log(posix.render(posix.fromWin32(logo)))
```

```text
assets\images\logo.png
assets/images/logo.png
```

## URL paths

`url` handles the path of an HTTP or HTTPS address, which is `/docs/a` in
`https://example.test/docs/a?q=1`. You give it plain names. It writes the
characters that mean something in a URL as escapes, so a `?` in a name becomes
`%3F` and does not start a query:

```ts
import { append, url } from "./src/facade/index.ts"

const files = url.parse("abs", "trailingSlash", "/files/")
const path = append(files, url.file(url.segment("what now?.pdf")))

const address = new URL("https://example.test")
address.pathname = url.render(path)
console.log(address.href)
```

```text
https://example.test/files/what%20now%3F.pdf
```

A URL path ends in `"trailingSlash"` or `"noTrailingSlash"`, because `/docs/`
and `/docs` can be different pages. Assign absolute paths to `pathname`, as
above. The standard `URL` adds a `/` in front of a relative one.

Read a path from outside with Hodos before you give it to `URL`, which resolves
`..` without telling you. It turns `/files/%2e%2e/admin` into `/admin`, since
`%2e` is an escaped dot. Hodos refuses that text, and it refuses an escaped
slash, an empty name as in `/a//b`, and `//` at the start, where a browser
reads a server.

`url.parse` accepts only the spelling that `url.render` writes, such as
`/caf%C3%A9` for `/café`. `url.parseLenient` also accepts:

- escapes in small letters (`%c3%a9`), and escapes that are not needed (`%41`
  for `A`)
- the characters `$&+,;=:@` as they are
- one `./` at the start, if a character other than `/` follows it.

## What Hodos does not protect against

Hodos checks text. It never looks at the disk or the network, and these dangers
are left to your program:

| Danger | What to do | Source |
| --- | --- | --- |
| A symbolic link that leads out of the folder | Open in a way that refuses links, or open first and check where the open file is. Resolving and checking a path before opening it leaves time for a change. | [CWE-59](https://cwe.mitre.org/data/definitions/59.html) |
| A file exchanged between the check and the use | Open once and check the open file. | [CWE-367](https://cwe.mitre.org/data/definitions/367.html) |
| Dangerous contents in a file with a valid name | Check the contents and store uploads where nothing executes them. | [CWE-434](https://cwe.mitre.org/data/definitions/434.html) |
| A program found through a search path | Start programs by their full path. | [CWE-427](https://cwe.mitre.org/data/definitions/427.html) |
| A command built from text | Pass arguments as a list. | [CWE-78](https://cwe.mitre.org/data/definitions/78.html) |
| A server or proxy that decodes a URL twice | Test the whole chain with the double-encoding rows in the [attack table](test/facade/attack-url-paths.ts). | [CWE-174](https://cwe.mitre.org/data/definitions/174.html) |
| Two names that a filesystem treats as one, for example by ignoring case or Unicode normalization (`é` can be stored as one character or as two) | Create files so that an existing file is an error. | [CWE-178](https://cwe.mitre.org/data/definitions/178.html) |

Hodos sets no limit on length, so a system can still refuse a long name. The
checks also depend on paths being made by the library. Casts, `any`, untyped
JavaScript, reflection and arrays altered to get around their type can break
them.

## What was tested

The tests include 41 families of known path attacks, each with its source. They
record what Hodos refuses, and what it accepts and why.

| System | How the tests run |
| --- | --- |
| Ubuntu 24.04, on x64 and ARM | on GitHub, for every pull request and every push to `main` |
| Windows Server 2025, and Windows 11 on ARM | the same |
| macOS | on a developer's machine before a change lands, and weekly on GitHub when a runner is free |

The runs on GitHub use Node 26.6.0.

Those tests check text. In a separate trial on 2026-12-23, we created 498 names
as files and directories on Windows Server 2025 (10.0.26100) and Windows 11 on
ARM (10.0.26200), through .NET and Node. Of the 406 names that Hodos accepts,
405 were created exactly as written. Windows refused the other one, which has
300 characters. The trial did not cover older versions of Windows, Explorer,
`cmd`, or device names without a folder in front of them.

## The algebra

You do not need this section to use Hodos. It explains why `append` cannot
fail, and why you can split up the building of a path as you like.

```ts
import { append, equals, posix } from "./src/facade/index.ts"

const a = posix.directoryFrom(["a"])
const b = posix.directoryFrom(["b"])
const c = posix.directoryFrom(["c"])

console.log(equals(append(append(a, b), c), append(a, append(b, c))))
console.log(equals(append(posix.empty, a), a))
```

```text
true
true
```

The first line says that grouping does not matter, and the second that the
empty directory changes nothing. Strings behave the same way with `+` and `""`.
Values with an operation like that are called a monoid. Relative directories
are the *free* monoid on names: a relative directory is exactly its list of
names, and two are equal only if their lists are.

An absolute directory is not part of that monoid, because it cannot be appended
to anything. Relative directories *act* on it: each one takes an absolute
directory to another below the same root.
[Research](docs/research.md#2-algebra) has the definitions and proofs, and the
tests check the laws on generated paths.

## Design

- [Vision and release contract](vision.md)
- [Decision-core architecture](docs/architecture.md)
- [Research, algebraic laws and accepted decisions](docs/research.md)
- [Original research brief](docs/brief.md)
- [Directions after 1.0](docs/future-directions.md)
- [The Roadmaker artwork and how to export it](docs/artwork/README.md)

## Development

Use Bun to install the pinned development dependencies and run the checks.

```sh
bun install --frozen-lockfile
bun run check
```

`bun run check` runs the agent baseline, the TypeScript compilations, the
vendor and skills lock checks, the layer gate, ESLint, the recursion audit and
their fixture tests, along with the path core tests.

## License

[MIT](LICENSE)
