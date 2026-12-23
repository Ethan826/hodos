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

A relative path can start with a dash, as in `-rf`. Pass paths to a command
after `--`, so that it does not read them as options.

A valid path gives no protection against

- symbolic links that leave a directory
- file systems that ignore case or Unicode normalization, where two
  different paths name the same file
- a server or proxy that decodes a URL more than once
- values forged with a cast, `any`, untyped JavaScript or reflection, and
  arrays altered to get around their type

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
