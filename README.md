# Hodos

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/artwork/the-roadmaker-dark.png">
  <img src="docs/artwork/the-roadmaker.png" width="100%" alt="The Roadmaker: a small roadmaker in a red cap sets a stone in a winding path while a crow waits on a milestone.">
</picture>

Hodos is a TypeScript library that builds and reads file paths and URL paths,
and checks every name that goes into them.

## An untrusted filename can escape its folder

Consider a server that saves uploaded files in `/srv/uploads`. Each upload
comes with a filename, and the person who sends it can write anything there.
Suppose someone sends `../../etc/passwd`, and the server adds it to the folder
with Node's
[`path.join`](https://nodejs.org/api/path.html#pathjoinpaths):

```ts
import { posix } from "node:path";

const filename = "../../etc/passwd";
console.log(posix.join("/srv/uploads", filename));
```

```text
/etc/passwd
```

We can't trust unsanitized input from userland. Here, an attacker has fashioned
a string that traverses directories in the filename position. `path.join` goes
up one folder for each `..`, so the server leaves the upload folder and writes
to `/etc/passwd`. This attack is called [path
traversal](https://cwe.mitre.org/data/definitions/22.html). A program that
[unpacks archives](https://security.snyk.io/research/zip-slip-vulnerability) can
be attacked in the same way, through the filenames in the archive.

Hodos requires you to check a filename before you add it to a path. Here
is the same server with two uploads, `report.pdf` and the filename from the
attack. We trust neither, so we check both with `uploadSegment` or its other
form, `safeUploadSegment`:

```ts
import { append, posix } from "./src/facade/index.ts";

const uploads = posix.parse("abs", "dir", "/srv/uploads/");

// This filename passes the check, so we can add it to the folder.
const report = posix.uploadSegment("report.pdf");
console.log(posix.render(append(uploads, posix.file(report))));

// This one does not, so we get an error and no filename to add.
const attack = posix.safeUploadSegment("../../etc/passwd");
console.log(attack);
```

```text
/srv/uploads/report.pdf
{ success: false, error: { code: 'ForbiddenCharacter', index: 2 } }
```

Hodos refused the second filename because it contains a `/`, which the error
locates at index 2. It also refuses `.` and `..`, so the path always stays below
`/srv/uploads`. The two functions make the same check. `uploadSegment` throws
when it refuses a filename, and `safeUploadSegment` returns a result.

TypeScript catches other mistakes before the program runs. It refuses to compile
code that tries:

- to append to a file, since only a directory contains other files
- to append an absolute path, such as `/etc/`, to another path
- to append a Windows path to a Linux path
- to append a plain string.

Use Hodos when filenames come from users or archives, or when one program handles
paths for several systems. Stay with `node:path` if you need to go up with `..`
or to resolve a path against the current directory. Hodos does neither.

## Status and installation

Hodos is in development and has no release yet. The package will be called
`hodos-path`. **Do not install it from npm today**. We have reserved the name
there, but the package, version 0.0.0, is empty.

To try it, clone the repository. You do not need to install or build anything
else if you have Node 24 or later, because the library has no dependencies and
Node runs its TypeScript directly. Save an example from this page as `try.ts` in
the top folder:

```sh
git clone https://github.com/Ethan826/hodos.git
cd hodos
node try.ts
```

Optional entry points for [Effect](https://effect.website),
[fp-ts](https://github.com/gcanti/fp-ts) and
[neverthrow](https://github.com/supermacro/neverthrow) are planned for the
release after 1.0.

## Reading and writing

`parse` turns text into a path, and `render` turns a path into text. You tell
`parse` where the path should start (`"abs"` for absolute, `"rel"` for
relative) and what it should end at (`"dir"` or `"file"`). Both become part of
the path's type.

Every function that can refuse a text has two forms. The plain one throws. The
`safe` one returns `{ success: true, data }` or `{ success: false, error }`, as
[Zod's `safeParse`](https://zod.dev/basics) does.

| Throws | Returns a result | Reads |
| --- | --- | --- |
| `parse` | `safeParse` | a path, spelled exactly as `render` writes it |
| `parseLenient` | `safeParseLenient` | a path, with a few other spellings |
| `segment` | `safeSegment` | one name |
| `uploadSegment` | `safeUploadSegment` | one untrusted filename, with stricter rules |
| `directoryFrom` | `safeDirectoryFrom` | a list of names, as a relative directory |
| `win32.share` | `win32.safeShare` | a Windows server and share |

From the error you can tell what was wrong, and where. When a server that sends
photos gets a request for `photos/../../secret.txt`, the path should lead to a
photo, but the `..` after `photos` goes back up. Both `safeParse` and `parse`
refuse the path:

```ts
import { posix } from "./src/facade/index.ts";

const result = posix.safeParse("rel", "file", "photos/../../secret.txt");
if (!result.success) console.log(result.error);

try {
  posix.parse("rel", "file", "photos/../../secret.txt");
} catch (error) {
  if (error instanceof Error) console.log(error.message);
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

`position` is the index of the bad name, and the first name has index 0. The
thrown `Error` has the same error object as its `cause`. Hodos leaves the text
you passed in out of its errors, apart from a `.` or `..`, because filenames can
be private and errors often end up in logs.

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
`win32.drive("C")` makes. `\\server\docs\` starts at a share, which
`win32.share("server", "docs")` makes. A share is a folder that a computer offers
on the network. Hodos refuses [`C:docs` and
`\docs`](https://learn.microsoft.com/en-us/dotnet/standard/io/file-path-formats),
whose meaning depends on the current directory or drive.

If you do not trust a path, look at where it starts before you open it. Suppose
a user types the path `\\evil.example\docs\plan.txt` into a Windows program.
The path leads to a share on the server `evil.example`. If the program opens the
file, Windows contacts that server, and can [send the server proof of the user's
login](https://attack.mitre.org/techniques/T1187). `win32.rootOf` tells you
where a path starts, so the program can refuse a share:

```ts
import { win32 } from "./src/facade/index.ts";

const typed = String.raw`\\evil.example\docs\plan.txt`;
const root = win32.rootOf(win32.parse("abs", "file", typed));

if (root.kind === "share") {
  console.log("not opened: the file is on", root.server);
}
```

```text
not opened: the file is on evil.example
```

A drive can be on another computer, because Windows can [give a share a drive
letter](https://learn.microsoft.com/en-us/windows/win32/api/winnetwk/nf-winnetwk-wnetaddconnection2w).
A share can be on this one, as `\\localhost\C$` is. Ignore letter case when you
compare the DNS names of two servers, [as DNS
does](https://www.rfc-editor.org/rfc/rfc4343). Hodos will not do it for you:
`rootOf` keeps the spelling of the server and the share, and `equals` treats
names that differ in letter case as different.

`win32.parse` expects backslashes and a capital drive letter.
`win32.parseLenient` also reads `c:/docs` as the directory `C:\docs\`.

### Why some names are refused

Some names that are ordinary on Linux are special or forbidden on Windows. This
is what happened when we created files with such names on Windows Server 2025
and on Windows 11 on ARM:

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
not of a file. `NUL.txt` worked on both versions of Windows, but Hodos refuses it
with `CON`, `COM1` and the other device names, because [Microsoft
says](https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file) not
to use them and that `NUL.txt` is equivalent to `NUL`.

Hodos also refuses `pipe`, `mailslot` and `IPC$` as the name of a share, because
these lead to channels for messages between programs.

### One path for both systems

If your program runs on both Windows and Linux, build each relative path once,
with `win32`. Every name that Hodos accepts for Windows is valid on POSIX too, so
`posix.fromWin32` can always convert the path. Here is the path of a logo that a
program ships in `assets/images`:

```ts
import { append, posix, win32 } from "./src/facade/index.ts";

const logo = append(
  win32.directoryFrom(["assets", "images"]),
  win32.file(win32.segment("logo.png")),
);
console.log(win32.render(logo));
console.log(posix.render(posix.fromWin32(logo)));
```

```text
assets\images\logo.png
assets/images/logo.png
```

## URL paths

`url` reads and writes the path of an HTTP or HTTPS address, which is `/docs/a`
in `https://example.test/docs/a?q=1`.

To link to a file called `what now?.pdf`, you have to escape the `?`, because a
`?` in a URL starts the query. If you put the plain name in the link, the
browser asks the server for `what now`. Give `url` the plain name, and it writes
the `?` as the escape `%3F`:

```ts
import { append, url } from "./src/facade/index.ts";

const files = url.parse("abs", "trailingSlash", "/files/");
const path = append(files, url.file(url.segment("what now?.pdf")));

const address = new URL("https://example.test");
address.pathname = url.render(path);
console.log(address.href);
```

```text
https://example.test/files/what%20now%3F.pdf
```

A URL path ends in `"trailingSlash"` or `"noTrailingSlash"`, because `/docs/`
and `/docs` can be different pages. Assign absolute paths to `pathname`, as
above. The standard `URL` adds a `/` in front of a relative one.

`URL` resolves `..` without telling you, so read a path from a request with
Hodos before you give it to `URL`. For example, it turns `/files/%2e%2e/admin`
into `/admin`, since `%2e` is an escaped dot. Hodos refuses the escaped dots. It
also refuses an escaped slash, an empty name as in `/a//b`, and `//` at the
start, where a browser reads a server.

`url.parse` accepts only the spelling that `url.render` writes, such as
`/caf%C3%A9` for `/café`. `url.parseLenient` also accepts:

- escapes in small letters (`%c3%a9`), and escapes that are not needed (`%41`
  for `A`)
- the characters `$&+,;=:@` as they are
- one `./` at the start, if a character other than `/` follows it.

## Untrusted filenames

A filename can be valid and still do harm, and `posix.segment` accepts every
filename that is valid on POSIX. Suppose someone uploads a file called
`.htaccess`. The [Apache web
server](https://httpd.apache.org/docs/current/howto/htaccess.html) reads
settings from files with that name, so the upload could change how the server
treats the folder. `safeSegment` accepts the name, but `safeUploadSegment`
refuses it because it starts with a dot:

```ts
import { posix } from "./src/facade/index.ts";

const filename = ".htaccess";
console.log(posix.safeSegment(filename).success);
console.log(posix.safeUploadSegment(filename));
```

```text
true
{ success: false, error: { code: 'LeadingCharacter' } }
```

`posix`, `win32` and `url` each have `uploadSegment`, with the same rules,
because a file uploaded to one system is often opened on another.
`uploadSegment` refuses:

- every name that `win32.segment` refuses
- names over 255 bytes, the most that common file systems store
- a dot, a dash, `~` or a space at the start
- characters that reverse the direction of text, which can make a name that
  ends in `.exe` seem to end in `.jpg`
- invisible characters, except where a script such as Persian or an emoji
  needs them
- characters that other programs can turn into `/`, `\` or `..`
- escapes such as `%2f`, which a server may decode to `/`.

Letters of every script pass, and so do most emoji. Some harmless names are
refused too, such as `.gitignore`, `請求¥5000.pdf` and `50%25%20off.pdf`.

`uploadSegment` does not look inside the file, and it accepts `page.php` and
`setup.exe`. It also accepts `1½ cups.txt`, although `½` can become `1/2` if one
program normalizes the name and another converts it to an old Windows character
set. The safest way is to store each upload under a name that you generate, and
use the checked name only for display.

## What Hodos does not protect against

Hodos checks only text and never reads the disk or the network, so your program
has to deal with these dangers itself:

| Danger | What to do | Source |
| --- | --- | --- |
| A symbolic link that leads out of the folder | Open with an option that refuses links, or open first and check where the open file is. Resolving and checking a path before opening it leaves time for a change. | [CWE-59](https://cwe.mitre.org/data/definitions/59.html) |
| A file exchanged between the check and the use | Open once and check the open file. | [CWE-367](https://cwe.mitre.org/data/definitions/367.html) |
| Dangerous contents in a file with a valid name | Check the contents and store uploads where nothing executes them. | [CWE-434](https://cwe.mitre.org/data/definitions/434.html) |
| A program found through a search path | Start programs by their full path. | [CWE-427](https://cwe.mitre.org/data/definitions/427.html) |
| A command built from text | Pass arguments as a list. | [CWE-78](https://cwe.mitre.org/data/definitions/78.html) |
| A server or proxy that decodes a URL twice | Test the whole chain with the double-encoding rows in the [attack table](test/facade/attack-url-paths.ts). | [CWE-174](https://cwe.mitre.org/data/definitions/174.html) |
| Two names that a filesystem treats as one, for example by ignoring case or Unicode normalization (`é` can be stored as one character or as two) | Create files so that an existing file is an error. | [CWE-178](https://cwe.mitre.org/data/definitions/178.html) |

A system can still refuse a long name, because only `uploadSegment` limits the
length. The checks also work only on paths that the library made. Code can get
around them with a cast, `any`, untyped JavaScript, reflection, or by altering
an array in a way that its type does not allow.

## What was tested

The tests include 41 families of known path attacks, each with its source. For
each attack, the tests record whether Hodos refuses the text, and if not, why.

| System | How the tests run |
| --- | --- |
| Ubuntu 24.04, on x64 and ARM | on GitHub, for every pull request and every push to `main` |
| Windows Server 2025, and Windows 11 on ARM | the same |
| macOS | on a developer's machine before each change is merged, and weekly on GitHub when a runner is free |

The runs on GitHub use Node 26.6.0.

Those tests check text. In a separate trial on 2026-12-23, we created 498 names
as files and directories on Windows Server 2025 (10.0.26100) and Windows 11 on
ARM (10.0.26200), through .NET and Node. Of the 406 names that Hodos accepts,
405 were created exactly as written. Windows refused the other one, which has
300 characters. The trial did not cover older versions of Windows, Explorer,
`cmd`, or device names without a folder in front of them.

## The laws behind `append`

You can skip this section and still use Hodos. `append` follows two laws, so you
can build a path in whatever groups of steps you like:

```ts
import { append, equals, posix } from "./src/facade/index.ts";

const a = posix.directoryFrom(["a"]);
const b = posix.directoryFrom(["b"]);
const c = posix.directoryFrom(["c"]);

console.log(equals(append(append(a, b), c), append(a, append(b, c))));
console.log(equals(append(posix.empty, a), a));
```

```text
true
true
```

The first `true` shows that grouping does not matter, and the second that the
empty directory changes nothing. Strings behave the same way with `+` and `""`.
Values that can be joined under these two laws are called a monoid. Relative
directories are the *free* monoid on names: a relative directory is exactly its
list of names, and two are equal only if their lists are. `append` cannot fail,
because it only joins two lists of names that Hodos has already checked.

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

`bun run check` compiles the TypeScript and runs ESLint. It checks that nobody
has edited the copied files or the shared agent instructions, that each folder
in `src` imports only from the folders it may, and that any recursion in the
source is on a list of approved exceptions, which is empty today. Then it runs
the tests of these checks and the tests of the library.

## License

[MIT](LICENSE)
