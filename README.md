# Hodos

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/artwork/the-roadmaker-dark.png">
  <img src="docs/artwork/the-roadmaker.png" width="100%" alt="The Roadmaker: a small roadmaker in a red cap sets a stone in a winding path while a crow waits on a milestone.">
</picture>

Lawful path construction for TypeScript.

Hodos models native filesystem paths and HTTP(S) URL pathnames as immutable
words of validated segments. Relative directories form a free monoid, and
absolute directories admit its right action. Path types preserve target,
rootedness and endpoint intent across composition.

`src` makes, writes and reads POSIX and Windows paths on any machine, and
HTTP(S) URL pathnames. The
library will also be tried in the Skills repository's fixture path workflow.

## Example

```ts
import { append, posix } from "./src/facade/index.ts"

const admit = (text: string) => {
  const result = posix.segment(text)
  switch (result._tag) {
    case "Success": return result.success
    case "Failure": throw new Error("Invalid segment: " + text)
  }
}

const base = append(posix.root, posix.directory([admit("srv")]))
const path = append(base, posix.file(admit("data.txt")))
console.log(posix.render(path))
```

Output: `/srv/data.txt`.

When the names start as plain text, `posix.directoryFrom(["srv", "data"])`
checks them all. It returns the directory, or the position of the first
text that is not a valid name and the reason.

`posix.parse("abs", "file", text)` reads the text of a path. You say where the
path starts and what it ends at, and get a path of that type or the reason for
refusing it. It accepts only what `posix.render` writes. `posix.parseLenient`
also accepts `src//lib`, `./src` and a directory with no `/` at the end.

`win32` offers the corresponding Windows path functions. Absolute paths
start at a drive, such as `win32.drive("C")`, or at a share, such as
`win32.share("server", "docs")`, which returns a result. Windows name
admission excludes device names such as `nul.txt`. The strict reader
requires canonical backslashes and capital drive letters.
`win32.parseLenient` also accepts spellings such as `c:/docs` for a directory.

`win32.rootOf(path)` inspects the path's spelling without consulting Windows.
It returns a frozen object with `kind` of `"drive"` (a capital drive letter),
`"share"` (a server and shared folder, preserving their spelling), or
`"relative"`. A share's server can be a NetBIOS name, DNS name or address,
including this computer as in `\\localhost\C$`
([Microsoft](https://learn.microsoft.com/en-us/dotnet/standard/io/file-path-formats)).
When Windows connects to a share via SMB (the Windows file sharing protocol),
it automatically attempts to authenticate and send credential information for
the current user to the server
([MITRE](https://attack.mitre.org/techniques/T1187/)).
`equals` treats server and share names that differ only in letter case as
different. Compare DNS names without regard to case
([RFC 4343](https://www.rfc-editor.org/rfc/rfc4343)).
Windows can also assign a drive letter to a network share, so a drive root
can refer to files on another computer
([Microsoft](https://learn.microsoft.com/en-us/windows/win32/api/winnetwk/nf-winnetwk-wnetaddconnection2w)).

The Windows filesystem trial tested Windows Server 2025 (10.0.26100) and
Windows 11 on ARM (10.0.26200) with Node 26.6.0 and PowerShell 7.6.11 on
NTFS. For 405 of 406 admitted names, all four creation calls reported
success and Node listed the requested names. Both .NET and Node opened
rendered paths through drives and local shares. The 300-character name
was refused. `bun run check:windows` runs on both systems on pull requests,
pushes to `main` and manual dispatch. Both systems passed all 2,984 tests in
[run 51390552215](https://github.com/Ethan826/hodos/actions/runs/51390552215).
Hodos preserves short-name spelling, even when
`Path.GetFullPath` expands an existing short name. The tests exclude
Explorer, cmd, older Windows, other filesystems and servers, and device
names without a preceding folder.
See [Windows filesystem observations](docs/windows-names.md).

Every admitted Windows name is valid on POSIX. Build a relative path with
`win32` to use it on both targets. `posix.fromWin32(path)` preserves its
names and endpoint and cannot fail.

`url.render` encodes each decoded name exactly once. The strict reader
`url.parse("abs", "noTrailingSlash", "/api/caf%C3%A9")` accepts only what
`url.render` writes, including `%24` for `$` and `%3A` for `:`. `url.parseLenient`
also accepts an escape that is not needed, such as `%41` for `A` or `%21`
for `!`, hexadecimal digits in either case, such as `%c3%A9`, and the
literal characters `$&+,;=:@`. It drops one `./` at the start when a
character other than `/` follows it. Both readers preserve the endpoint
and reject empty inner names, encoded slashes and dot names.

Assign a rendered absolute path to a standard URL's pathname.

```js
import { url } from "./src/facade/index.ts"

const path = url.parse("abs", "noTrailingSlash", "/api/caf%C3%A9")
if ("success" in path) {
  const address = new URL("https://example.test")
  address.pathname = url.render(path.success)
  console.log(address.href)
}
```

The origin stays the same. Assigning a relative pathname gains a leading
`/`. Validate raw pathname text before passing it to the standard URL
parser, which can resolve dot segments.

A relative path can start with a dash, as in `-rf`. In particular,
`posix.parseLenient` reads `./-rf` as `-rf`, which a command can interpret
as an option. Pass paths after `--` when the command supports it.

## Security limits

Hodos validates path text without accessing the filesystem. Callers must
also guard against these dangers.

| Danger | What to do | Source |
| --- | --- | --- |
| A symbolic link that leads out of the folder | Open in a way that refuses links, or open first and check where the open file is. Resolving and checking a path before opening it leaves time for a change. | [CWE-59](https://cwe.mitre.org/data/definitions/59.html) |
| A file exchanged between the check and the use | Open once and check the open file. | [CWE-367](https://cwe.mitre.org/data/definitions/367.html) |
| Dangerous contents in a file with a valid name | Check the contents and store uploads where nothing executes them. | [CWE-434](https://cwe.mitre.org/data/definitions/434.html) |
| A program found through a search path | Start programs by their full path. | [CWE-427](https://cwe.mitre.org/data/definitions/427.html) |
| A command built from text | Pass arguments as a list. | [CWE-78](https://cwe.mitre.org/data/definitions/78.html) |
| A server or proxy that decodes a URL twice | Test the whole chain with the double-encoding rows in the [attack table](test/facade/attack-url-paths.ts). | [CWE-174](https://cwe.mitre.org/data/definitions/174.html) |
| Two names that a filesystem treats as one, for example by ignoring case or Unicode normalization | Create files so that an existing file is an error. | [CWE-178](https://cwe.mitre.org/data/definitions/178.html) |

The path types also depend on values being constructed through the library.
Casts, `any`, untyped JavaScript, reflection and arrays altered to get around
their type can break those guarantees.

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
vendor and skills lock checks, the layer gate, ESLint, the recursion audit
and their fixture tests, along with the path core tests.

The npm name is `hodos-path`. The package is private during development, and
its entry points are not defined yet.

## License

[MIT](LICENSE)
