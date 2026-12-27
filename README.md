# Hodos

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Ethan826/hodos/main/docs/artwork/the-roadmaker-dark.png">
  <img src="https://raw.githubusercontent.com/Ethan826/hodos/main/docs/artwork/the-roadmaker.png" width="100%" alt="The Roadmaker: a small roadmaker in a red cap sets a stone in a winding path while a crow waits on a milestone.">
</picture>

Hodos is a TypeScript library for building and reading file paths and URL paths.
You check each name once, join the checked names into a path, and turn the path
into text at the point where your program needs text. Hodos works on its own,
and has adapters for [Effect](https://effect.website),
[neverthrow](https://github.com/supermacro/neverthrow) and
[fp-ts](https://github.com/gcanti/fp-ts).

## It's easy to mess up manually building paths

You have probably written a function like this one, which gives the file for a
user's profile:

```ts
const profilePath = (username: string) =>
  `/srv/app/data/users/${username}.json`;

console.log(profilePath("ada"));
console.log(`/srv/trial/${profilePath("ada")}`);
```

```text
/srv/app/data/users/ada.json
/srv/trial//srv/app/data/users/ada.json
```

The second line is a mistake. We wanted the same file under `/srv/trial`, and put
that folder in front of a path that already started at the root. The result is a
string like any other, so TypeScript accepts it.

The function also has three faults of design:

- It has more than one reason to change. You have to edit it when profiles move
  within the application, when the application moves to another folder, and when
  the program has to run on Windows.
- It mixes levels of abstraction. Where a profile belongs is a fact about your
  application, and `/` is a detail of Linux.
- It has its dependencies backwards. Code about profiles should not depend on
  the operating system.

## TypeScript catches the mistake when you join paths instead of strings

Here is the first path again, with Hodos:

```ts
import { append, posix } from "hodos-path";

const dataFolder = posix.parse("abs", "dir", "/srv/app/data/");
const profile = posix.parse("rel", "file", "users/ada.json");

console.log(posix.render(append(dataFolder, profile)));
```

```text
/srv/app/data/users/ada.json
```

`parse` reads text and returns a path. You tell it what you expect: `dataFolder`
is an absolute directory, and `profile` is a relative file. `append` joins the
two, and `render` turns the result into text.

TypeScript knows what each path is. If `profile` were an absolute path, as in the
mistake above, the call to `append` would not compile. You also cannot append
anything to a file, or append a plain string.

## You can write a function once for Linux and Windows

To fix the design of `profilePath`, give it the path functions as an argument:

```ts
import { append, posixPaths, win32Paths } from "hodos-path";
import type { NativePaths } from "hodos-path";

const profilePath = (paths: NativePaths, username: string) => {
  const users = paths.directoryFrom(["users"]);
  const addJson = paths.withExtension(paths.extension("json"));
  const name = addJson(paths.segment(username));
  return paths.safeRender(append(users, paths.file(name)));
};

console.log(profilePath(posixPaths, "ada"));
console.log(profilePath(win32Paths, "ada"));
```

```text
{ success: true, data: 'users/ada.json' }
{ success: true, data: 'users\\ada.json' }
```

`posixPaths` and `win32Paths` have the same functions, described by the interface
`NativePaths`. You choose one of them where your program starts, for example with
`process.platform === "win32" ? win32Paths : posixPaths`. `profilePath` now says
only that a profile is a JSON file in `users`, so you edit it only when that
changes.

`segment` checks one name. It refuses `..`, a name with a `/` in it, and a name
that Windows reserves, such as `NUL`. `safeRender` returns a result, because
writing can fail: a path that starts at `C:\` cannot be written for Linux.

Hodos does not check which system it is running on, so you can test the Windows
paths on a Mac.

Use Hodos when your program builds paths out of parts, and above all when some
of the names come from users or the program runs on several systems.

Stay with `node:path` for now if your program goes up with `..`. Hodos can't go
up yet. [Directions after 1.0](https://github.com/Ethan826/hodos/blob/main/docs/future-directions.md) has the plans for
that, including zippers, which let a program move up and down in a tree of
folders. Hodos also does not resolve a path against the current directory.

## With Effect, your program asks for its paths

Effect is an ecosystem for building reliable software in TypeScript. A value of
its main type, `Effect<Success, Error, Requirements>`, describes work that you
run later. The three parameters are the type of the value that the work produces,
the errors that you can expect from it, and the services that it needs. You
supply each service with a *layer* before you run the work.

The adapter has a service called `Paths`, which contains the path functions, and
one layer of it for each system:

```ts
import { Console, Effect, pipe, Result } from "effect";
import { append, Paths } from "hodos-path/effect";
import type { NativePaths } from "hodos-path/effect";

const profilePath = (paths: NativePaths, username: string) =>
  Result.gen(function* () {
    const users = yield* paths.directoryFrom(["users"]);
    const json = yield* paths.extension("json");
    const name = yield* paths.segment(username);
    const file = pipe(name, paths.withExtension(json), paths.file);
    return yield* paths.render(append(users, file));
  });

const showProfile = Effect.fn("showProfile")(function* (username: string) {
  const paths = yield* Paths;
  const result = profilePath(paths, username);
  const profile = yield* Effect.fromResult(result);
  yield* Console.log(profile);
});

const onLinux = Effect.provide(Paths.layerPosix);
const onWindows = Effect.provide(Paths.layerWin32);
await Effect.runPromise(pipe(showProfile("ada"), onLinux));
await Effect.runPromise(pipe(showProfile("ada"), onWindows));
```

```text
users/ada.json
users\ada.json
```

`profilePath` is an ordinary function that returns a `Result`: either the text of
the path, or the reason for a refusal. Inside `Result.gen`, `yield*` takes the
value out of a result, and the function ends at the first refusal.

In `showProfile`, you can read `yield*` as you would read `await`. `yield* Paths`
gives you the path functions of the layer that you supply at the end.
`Effect.fromResult` makes the result part of the program, so a refused name
becomes one of the errors in the program's type. You can handle one kind of
refusal by its name with `Effect.catchTag`.

If you run `showProfile` without a layer, the program does not compile.

## With neverthrow, you pass the same service as an argument

In [neverthrow](https://github.com/supermacro/neverthrow), a function that can
fail returns a `Result`. The adapter's functions do that, so you can chain them:

```ts
import { Result } from "neverthrow";
import { append, posixPaths } from "hodos-path/neverthrow";
import type { NativePaths } from "hodos-path/neverthrow";

const profilePath = (paths: NativePaths, filename: string) =>
  Result.combine([paths.directoryFrom(["users"]), paths.segment(filename)])
    .map(([users, name]) => append(users, paths.file(name)))
    .andThen(paths.render);

console.log(profilePath(posixPaths, "ada.json"));
console.log(profilePath(posixPaths, "ada/settings.json"));
```

```text
Ok { value: 'users/ada.json' }
Err { error: { code: 'ForbiddenCharacter', index: 3 } }
```

Hodos refused the second filename because of the `/` at index 3.

[Examples](https://github.com/Ethan826/hodos/blob/main/docs/examples.md) has eight tasks, each written with Effect and with
neverthrow. It also shows the fp-ts adapter, where the service is one part of a
`Reader`'s environment.

## You can build the end of a path before you know its start

The code for profiles can build `users/ada.json` without knowing where the
application keeps its data. The code that calls it can then put `/srv/app/data/`
in front, or a temporary folder in a test. It does not matter which parts you
join first, because `append` gives the same path either way.

## A folder can be optional

Suppose that some users belong to a team, and that each team's profiles go in a
folder of their own. Ada's profile is `users/red/ada.json` if Ada is on the red
team, and `users/ada.json` if Ada has no team. With strings, an empty team name
gives `users//ada.json`, unless you remember to leave out the extra `/`.

With Hodos, `teamFolder` returns `paths.empty` for a user without a team. That is
a directory with no names in it, so appending it adds nothing to the path:

```ts
import { append, posixPaths } from "hodos-path";
import type { NativePaths } from "hodos-path";

const teamFolder = (paths: NativePaths, team: string | undefined) =>
  team === undefined ? paths.empty : paths.directoryFrom([team]);

const profileFile = (paths: NativePaths, filename: string, team?: string) => {
  const users = paths.directoryFrom(["users"]);
  const folder = append(users, teamFolder(paths, team));
  const file = paths.file(paths.segment(filename));
  return paths.safeRender(append(folder, file));
};

console.log(profileFile(posixPaths, "ada.json", "red"));
console.log(profileFile(posixPaths, "ada.json"));
```

```text
{ success: true, data: 'users/red/ada.json' }
{ success: true, data: 'users/ada.json' }
```

`profileFile` appends the team's folder every time, and never has to ask whether
there is one.

[The laws behind `append`](#the-laws-behind-append) explains why you can group the
parts as you like and why `paths.empty` adds nothing.

## Installation

```sh
npm install hodos-path
```

You need Node 22 or later, or [Bun](https://bun.sh). To compile your program,
use TypeScript 5.4 or later.

To run an example from this page, use Bun, or Node 22.18 or later. Earlier
versions of Node 22 [cannot run a TypeScript
file](https://nodejs.org/docs/latest-v22.x/api/typescript.html) without an extra
option. Save the example as `try.mts` in the folder where you installed Hodos:

```sh
node try.mts
```

The name ends in `.mts` because Node can refuse the `import` lines of a `.ts` file
if your `package.json` does not say `"type": "module"`. With Bun, run
`bun try.mts`.

The library has no dependencies. If you use its adapter for Effect, neverthrow or
fp-ts, install that library too, for example with `npm install effect`.

If you publish a library whose functions take or return Hodos paths, list
`hodos-path` in its
[`peerDependencies`](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#peerdependencies),
so that your library and the program that uses it share one copy of Hodos. With
two copies installed, each copy refuses the paths of the other with the code
`NotAPath`, and its checked names with `NotAName`.

## `parse` reads a path, and `render` writes it

`parse` turns text into a path, and `render` turns a path into text. You tell
`parse` where the path should start (`"abs"` for absolute, `"rel"` for
relative) and what it should end at (`"dir"` or `"file"`). Both become part of
the path's type.

Every function in this table has two forms. The plain one throws. The `safe` one
returns `{ success: true, data }` or `{ success: false, error }`, as [Zod's
`safeParse`](https://zod.dev/basics) does.

| Throws | Returns a result | Reads |
| --- | --- | --- |
| `parse` | `safeParse` | a path, spelled exactly as `render` writes it |
| `parseLenient` | `safeParseLenient` | a path, with a few other spellings |
| `segment` | `safeSegment` | one name |
| `uploadSegment` | `safeUploadSegment` | one untrusted filename, with stricter rules |
| `extension` | `safeExtension` | a file extension of ASCII letters and digits, such as `json` |
| `directoryFrom` | `safeDirectoryFrom` | a list of names, as a relative directory |
| `win32.share` | `win32.safeShare` | a Windows server and share |

Use `parseLenient` for a directory from `process.cwd()`, `os.tmpdir()` or a
settings file. Such a directory usually has no separator at the end. `parse`
refuses `/srv/data`, for example, because it expects `/srv/data/`.

`posix`, `win32` and `url` each have these functions, and so do `posixPaths` and
`win32Paths`. Only `win32` has `share`. For writing, `posixPaths` and
`win32Paths` have only `safeRender`, because writing can fail when a path starts
at a root of the other system. The adapters use the plain names, and return the
result type of their library.

`append`, `file`, `posix.render` and most other functions that take a path or a
checked name have no safe form. Neither has `win32.drive`, which takes one
capital letter. TypeScript finds most wrong arguments to them before your
program runs. If one arrives anyway, these functions throw, in the adapters too.
`safeRender` takes a path as well, and returns the failure, as `render` of a
path service does in the adapters.

From the error you can tell what was wrong, and where. When a web server gets a
request for `/photos/../../secret.txt`, the path should lead to a photo, but a
server that follows the `..` after `photos` leaves the folder of photos. Both
`safeParse` and `parse` refuse the path:

```ts
import { url } from "hodos-path";

const request = "/photos/../../secret.txt";

const result = url.safeParse("abs", "noTrailingSlash", request);
if (!result.success) console.log(result.error);

try {
  url.parse("abs", "noTrailingSlash", request);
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
thrown `Error` has the same error object as its `cause`. Hodos keeps your text
out of its errors, apart from a `.` or `..`, because filenames can be private
and errors often end up in logs.

Give a `switch` on `code` a `default` case, because a later 1.x version can add a
code. For example, a newly found attack on filenames may need a new rule in
`uploadSegment`, with a code of its own.

`JSON.parse` returns `any`, so TypeScript lets you pass a number or a list from it
where Hodos expects text or a path. Hodos refuses such a value when your program
runs. The code depends on what belongs there:

| What Hodos expects | Code for a value of another kind |
| --- | --- |
| text | `NotText` |
| a path | `NotAPath` |
| a checked name | `NotAName` |
| a checked extension | `NotAnExtension` |
| a list | `NotAList`, also for a list with an empty place, such as `new Array(3)` |
| a drive letter | `InvalidRoot` |
| the server or the name of a share | `InvalidServer` or `InvalidShareName` |

A valid path in the wrong place also gives `NotAPath`, for example a Windows
path that you pass to `posix.render`.

To save a path or send it to another program, write it with `render`, and read
the text with `parse` when you need the path again. `JSON.stringify` writes a
path as `{}`. `structuredClone`, which copies a value, also gives an empty
object. Hodos refuses both with `NotAPath`.

To compare two paths of the same kind, such as two `posix` paths, call `equals`.
`===` can give `false` for equal paths, because each call of `parse` makes a new
object. In a test with Node's `assert`, import `deepEqual` from
`node:assert/strict`. In Node, the one from plain `node:assert` accepts any two
paths, so the test passes even when they differ.

To look at a path while you debug, pass it to `console.log`. Node and Bun show
where the path starts, how it ends, and its names:

```ts
import { win32 } from "hodos-path";

const plan = win32.parse("abs", "file", String.raw`C:\docs\plan.txt`);
console.log(plan);
```

```text
{
  target: 'win32',
  anchor: 'abs',
  root: { kind: 'drive', letter: 'C' },
  endpoint: 'file',
  names: [ 'docs', 'plan.txt' ]
}
```

This output contains the names, unlike the errors of Hodos. Remove the line if
the names are private and the output goes to a log. In a template such as
`${plan}`, a path becomes `[object Object]`, so call `render` when you want its
text.

## `posix` is for Linux and macOS

[POSIX](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap03.html)
is the standard behind paths on Linux and macOS, such as `/srv/data.txt`. A
name may contain any character except `/` and NUL, the character with code
zero. Hodos also refuses an empty name, `.` and `..`, and half of a surrogate
pair (the two units in which JavaScript stores a character such as an emoji).

`posix.render` ends a directory with `/`, and `posix.parse` expects that `/`.
`posix.parseLenient` also accepts `src//lib`, `./src`, and a directory with no
`/` at the end.

A name can start with a dash. `posix.parseLenient` reads `./-rf` as `-rf`,
which a command such as `rm` can take for an option. Put `--` before the paths
when the command supports it.

## `win32` is for Windows

`win32` has the same functions for Windows, and they work on any system. An
absolute path starts at a drive, as `C:\docs\` does, or at a share, as
`\\server\docs\` does. A share is a folder that a computer offers on the
network. `win32.drive("C")` and `win32.share("server", "docs")` make the two
kinds of start. Hodos refuses [`C:docs` and
`\docs`](https://learn.microsoft.com/en-us/dotnet/standard/io/file-path-formats),
whose meaning depends on the current directory or drive.

If you do not trust a path, look at where it starts before you open it. Suppose
a user types the path `\\evil.example\docs\plan.txt` into a Windows program. The
path leads to a share on the server `evil.example`. If the program opens the
file, Windows contacts that server, and can [send proof of the user's login to
that server](https://attack.mitre.org/techniques/T1187). `win32.rootOf` tells
you where a path starts, so the program can refuse a share:

```ts
import { win32 } from "hodos-path";

const typed = String.raw`\\evil.example\docs\plan.txt`;
const root = win32.rootOf(win32.parse("abs", "file", typed));

if (root.kind === "share") {
  console.log("not opened: the file is on", root.server);
}
```

```text
not opened: the file is on evil.example
```

You cannot tell from a drive letter that a file is on the user's own computer,
because Windows can [give a share a drive
letter](https://learn.microsoft.com/en-us/windows/win32/api/winnetwk/nf-winnetwk-wnetaddconnection2w).
Nor can you tell from a share that a file is on another computer:
`\\localhost\C$` is on the user's own. So are the files below `\\wsl$\Ubuntu\`,
where Windows shows [the files of a Linux
distribution](https://learn.microsoft.com/en-us/windows/wsl/filesystems) that is
installed on the same computer. `rootOf` calls these shares too, so a program
that refuses every share also refuses the user's own Linux files.

Ignore letter case when you compare the DNS names of two servers, [as DNS
does](https://www.rfc-editor.org/rfc/rfc4343).
Hodos will not ignore letter case for you: `rootOf` keeps the spelling of the
server and the share, and `equals` treats names that differ in letter case as
different.

`win32.parse` expects backslashes and a capital drive letter.
`win32.parseLenient` also reads `c:/docs` as the directory `C:\docs\`.

### Names that Windows or Hodos refuses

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
[stream](https://learn.microsoft.com/en-us/windows/win32/fileio/file-streams), a
second set of contents inside the file `a`. `NUL` is the name of a device and
not of a file. `NUL.txt` worked on both versions of Windows, but Hodos refuses
it with `CON`, `COM1` and the other device names, because [Microsoft
says](https://learn.microsoft.com/en-us/windows/win32/fileio/naming-a-file) not
to use device names and that `NUL.txt` is equivalent to `NUL`.

Hodos also refuses `pipe`, `mailslot` and `IPC$` as the name of a share, because
a share with one of these names leads to a channel for messages between
programs.

### One function can write a path for both systems

If your program runs on both Windows and Linux, write its functions with
`NativePaths`, and choose the system in the setup. Here is the path of a logo
that you ship with a program, in `assets/images`:

```ts
import { append, posixPaths, win32Paths } from "hodos-path";
import type { NativePaths } from "hodos-path";

const logoPath = (paths: NativePaths) => {
  const images = paths.directoryFrom(["assets", "images"]);
  const logo = paths.file(paths.segment("logo.png"));
  return paths.safeRender(append(images, logo));
};

console.log(logoPath(posixPaths));
console.log(logoPath(win32Paths));
```

```text
{ success: true, data: 'assets/images/logo.png' }
{ success: true, data: 'assets\\images\\logo.png' }
```

`NativePaths` uses the Windows rules for names on both systems, because every
name that Hodos accepts for Windows is valid on POSIX too. If you have a
relative path from `win32`, `posix.fromWin32` can always convert it, for the
same reason.

## `url` is for web addresses

`url` reads and writes the path of an HTTP or HTTPS address, which is `/docs/a`
in `https://example.test/docs/a?q=1`.

To link to a file called `what now?.pdf`, you have to escape the `?`, because a
`?` in a URL starts the query. If you put the plain name in the link, the
browser asks the server for `what now`. Give `url` the plain name, and it writes
the `?` as the escape `%3F`:

```ts
import { append, url } from "hodos-path";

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

`URL` resolves `..` and reports no error, so read a path from a request with
Hodos before you give it to `URL`. For example, `URL` turns
`/files/%2e%2e/admin` into `/admin`, since `%2e` is an escaped dot. Hodos
refuses an escaped `.` or `..` as a name. It also refuses an escaped slash, an
empty name as in `/a//b`, and `//` at the start, where a browser reads a server.

`url.parse` accepts only the spelling that `url.render` writes, such as
`/caf%C3%A9` for `/café`. `url.parseLenient` also accepts:

- escapes in small letters (`%c3%a9`), and escapes that are not needed (`%41`
  for `A`)
- the characters `$&+,;=:@[]^|` as they are, apart from a colon in the first name
  of a relative path
- one `./` at the start, if a character other than `/` follows it.

In a relative path, write a colon in the first name as `%3A`, or put `./` in
front. For a page called `12:30`, that is `12%3A30` or `./12:30`. A browser can
take the text before a plain colon for a scheme, the part of an address such as
`https` or `mailto`, and [the standard for
URLs](https://www.rfc-editor.org/rfc/rfc3986#section-4.2) does not allow a colon
there. `url.parseLenient` refuses `12:30` with the code `InvalidEncoding`, and
reads `/12:30`. `url.render` writes the `%3A` for you.

## Checking names also stops a common attack

Consider a server that saves uploaded files in `/srv/uploads`. The person who
sends a file can write anything as its name. Suppose someone sends
`../../root/.ssh/authorized_keys`, and the server adds it to the folder with Node's
[`path.join`](https://nodejs.org/api/path.html#pathjoinpaths):

```ts
import { posix } from "node:path";

const filename = "../../root/.ssh/authorized_keys";
console.log(posix.join("/srv/uploads", filename));
```

```text
/root/.ssh/authorized_keys
```

We can't trust unsanitized input from users. Here, an attacker has fashioned
a string that traverses directories in the filename position. `path.join` goes
up one folder for each `..`, so the server leaves the upload folder and writes
to `/root/.ssh/authorized_keys`. That file lists the keys that can log in to the
server, so the attacker can now log in with their own. This attack is called [path
traversal](https://cwe.mitre.org/data/definitions/22.html). A program that
[unpacks archives](https://security.snyk.io/research/zip-slip-vulnerability) can
be attacked in the same way, through the filenames in the archive.

Hodos requires you to check a filename before you add it to a path. Here is the
same server with two uploads, `report.pdf` and the filename from the attack. We
trust neither, so `uploadPath` checks both with `safeUploadSegment`:

```ts
import { append, posixPaths } from "hodos-path";
import type { NativePaths, Path } from "hodos-path";

const uploadPath = (
  paths: NativePaths,
  uploads: Path<"native", "abs", "dir">,
  filename: string,
) => {
  const name = paths.safeUploadSegment(filename);
  if (!name.success) return name;
  return paths.safeRender(append(uploads, paths.file(name.data)));
};

const uploads = posixPaths.parse("abs", "dir", "/srv/uploads/");
console.log(uploadPath(posixPaths, uploads, "report.pdf"));
console.log(uploadPath(posixPaths, uploads, "../../root/.ssh/authorized_keys"));
```

```text
{ success: true, data: '/srv/uploads/report.pdf' }
{ success: false, error: { code: 'ForbiddenCharacter', index: 2 } }
```

Hodos refused the second filename because it contains a `/`, and the error gives
the index of that `/`, which is 2. Hodos also refuses `.` and `..`, so the path
always stays below `/srv/uploads`.

### Valid filenames can still be unsafe

`segment` checks only that a name is valid, and `.htaccess` is a valid name. The
[Apache web server](https://httpd.apache.org/docs/current/howto/htaccess.html)
reads settings from files with that name, so someone who uploads one could
change how the server treats the folder. `uploadSegment` refuses the name,
because it starts with a dot.

`posix`, `win32`, `url` and `NativePaths` each have `uploadSegment`, with the
same rules, because a file uploaded to one system is often opened on another.
`uploadSegment` refuses:

- every name that `win32.segment` refuses
- names over 255 bytes, the most that common file systems store
- a dot, a dash or `~` at the start, and `%2d` and `%7e`, the escapes of a dash
  and `~`, in the same place
- white space at the start or the end, and three or more white space characters
  in a row, which can push an ending such as `.exe` out of view
- characters that reverse the direction of text, which can make a name that
  ends in `.exe` seem to end in `.jpg`
- most characters that you cannot see, such as the zero-width space (U+200B) and
  the blank braille pattern (U+2800), unless a script such as Persian or an
  emoji needs them
- characters such as the fullwidth slash `／`, which other programs can turn
  into `/`, `\` or `..`
- escapes such as `%2f`, which a server may decode to `/`
- names in the form of a short name, such as `GIT~1.TXT`. Windows can give a file
  a second, short name of this form, so a program that opens `GIT~1` can get the
  folder `.git`
- characters that Unicode leaves for private use, because each program can give
  them a meaning of its own
- names that an older Windows program could turn into a path out of your folder,
  into a hidden name such as `.htaccess`, into a short name, or into a name that
  starts with a dash or `~`, such as `─ notes.txt` and `～root`.

`uploadSegment` accepts most emoji, and letters of every script with a few
exceptions, such as `Š` at the start. It accepts one or two spaces between
words, as in `Invoice  2026.pdf`. But it refuses some harmless names, such as
`.gitignore`, `Škoda.pdf`, `Q：質問.txt`, `1～3.pdf`, `請求¥5000.pdf` and
`50%25%20off.pdf`, because another program could give them a special meaning.
For example, an older Windows program converts a name to its own character set.
If that set lacks a character, Windows can write another one in its place,
usually a similar one. So `1～3.pdf` could become `1~3.pdf`, which has the form
of a short name. For one character set, Windows even writes a `\` in place of
`Š`. A `\` at the start means the root of the drive, so `Škoda.pdf` could become
a path out of your folder.

If you want to accept a name such as `Škoda.pdf`, put text of your own in front
before you check: `uploadSegment` accepts `file-Škoda.pdf`. An older program
could still turn that name into a path to a subfolder, but the path stays in
your folder. For `1～3.pdf`, the text has to be longer. A short name has at most
eight characters before the ending, so `upload-1～3.pdf` passes, but
`file-1～3.pdf` does not. Text in front does not help `請求¥5000.pdf` or
`50%25%20off.pdf`, because `uploadSegment` refuses `¥` and `%25` anywhere in a
name. Other programs can turn `¥` into `\` and `%25` into `%`, which can start a
new escape. Store such a file under a name that you generate, and keep the
original name only for display.

If a program converts names to another character set, check each name again
after the conversion.

`uploadSegment` can accept a name on one version of Node and refuse it on
another, because each version has its own copy of Unicode, the standard that
lists characters and says which of them are letters or emoji. For example, a
name can have a star, `★`, followed by U+FE0F, an invisible character that asks
for the emoji style. `uploadSegment` accepts that name on Node 24.13.0, which
has Unicode 16, and refuses it on Node 26.6.0, which has Unicode 17. If you
check stored names again after you update Node, decide first what your program
does with a name that is now refused.

The check does not look inside the file, so `page.php` and `setup.exe` pass. So
does `1½ cups.txt`, although `½` can become `1/2` if one program normalizes the
name and another converts it to an old Windows character set. The safest way is
to store each upload under a name that you generate, and use the checked name
only for display.

## What Hodos does not protect against

Hodos checks only text and never reads the disk or the network, so your program
has to deal with these dangers itself:

| Danger | What to do | Source |
| --- | --- | --- |
| A symbolic link that leads out of the folder | Open with an option that refuses links, or open first and check where the open file is. If you resolve and check a path before you open it, someone can replace the link in between. | [CWE-59](https://cwe.mitre.org/data/definitions/59.html) |
| Someone replaces a file after your program checks it and before your program uses it | Open once and check the open file. | [CWE-367](https://cwe.mitre.org/data/definitions/367.html) |
| Dangerous contents in a file with a valid name | Check the contents and store uploads where nothing executes them. | [CWE-434](https://cwe.mitre.org/data/definitions/434.html) |
| A program found through a search path | Start programs by their full path. | [CWE-427](https://cwe.mitre.org/data/definitions/427.html) |
| A command built from text | Pass arguments as a list. | [CWE-78](https://cwe.mitre.org/data/definitions/78.html) |
| A server or proxy that decodes a URL twice | Test the whole chain with the double-encoding rows in the [attack table](https://github.com/Ethan826/hodos/blob/main/test/facade/attack-url-paths.ts). | [CWE-174](https://cwe.mitre.org/data/definitions/174.html) |
| Two names that a filesystem treats as one, for example by ignoring case or Unicode normalization (`é` can be stored as one character or as two) | Create files so that an existing file is an error. | [CWE-178](https://cwe.mitre.org/data/definitions/178.html) |

A system can still refuse a long name, because only `uploadSegment` limits the
length.

A cast, `any` or untyped JavaScript can get plain text past TypeScript where a
path or a name belongs. Hodos refuses that text when your program runs. The
checks do not protect you from code that runs in your own program. Such code can
call `Object.getOwnPropertySymbols` on a name to find the hidden property where
Hodos keeps the text, and then make a name such as `../../secret.txt`. A person
who only sends your program a filename cannot do this.

## Tests run on Linux, Windows and macOS

The tests include 42 families of known path attacks, each with its source. For
each attack, the tests record whether Hodos refuses the text, and if not, why.

| System | How the tests run |
| --- | --- |
| Ubuntu 24.04, on x64 and ARM | on GitHub, for every pull request and every push to `main` |
| Windows Server 2025, and Windows 11 on ARM | on GitHub, for every pull request and every push to `main` |
| macOS | all but the speed tests run on a developer's machine before each change is merged. All of them run weekly on GitHub, when a runner is free |

The runs on GitHub use Node 26.6.0. One more run on Ubuntu uses Node 24.0.0. The
full tests need a newer Node than 22.0.0, the lowest version that Hodos
supports. So another run installs the built package on Node 22.0.0, calls its
functions and compares the results with the expected ones.

The tests above check text. In a separate trial on 2026-12-23, we created 498
names as files and directories on Windows Server 2025 (10.0.26100) and Windows
11 on ARM (10.0.26200), through .NET and Node. Of the 406 names that Hodos
accepts, Windows created 405 exactly as written. It refused the other one, which
has 300 characters. The trial did not cover older versions of Windows, Explorer,
`cmd`, or device names without a folder in front of them.

GitHub repeats the trial on both systems for every pull request. It also asks
Windows where a few names without a folder lead, such as `NUL` and `COM0`, and
fails if Hodos accepts a name that leads to a device.

## The laws behind `append`

You can skip this section and still use Hodos. `append` follows two laws, so you
can build a path in whatever groups of steps you like:

```ts
import { append, equals, url } from "hodos-path";

const a = url.directoryFrom(["a"]);
const b = url.directoryFrom(["b"]);
const c = url.directoryFrom(["c"]);

console.log(equals(append(append(a, b), c), append(a, append(b, c))));
console.log(equals(append(url.empty, a), a));
```

```text
true
true
```

The first `true` shows that grouping does not matter, and the second that the
empty directory changes nothing. Strings behave the same way with `+` and `""`.
Values that can be joined under these two laws are called a monoid. Relative
directories are the *free* monoid on names: a relative directory is exactly its
list of names, and two are equal only if their lists are.

An absolute directory is not part of that monoid, because it cannot be appended
to anything. Relative directories *act* on absolute ones: when you append a
relative directory to an absolute directory, you get an absolute directory below
the same root. [Research](https://github.com/Ethan826/hodos/blob/main/docs/research.md#2-algebra) has the definitions and
proofs, and the tests check the laws on generated paths.

## Design

- [Vision and release contract](https://github.com/Ethan826/hodos/blob/main/vision.md)
- [Decision-core architecture](https://github.com/Ethan826/hodos/blob/main/docs/architecture.md)
- [Research, algebraic laws and accepted decisions](https://github.com/Ethan826/hodos/blob/main/docs/research.md)
- [Original research brief](https://github.com/Ethan826/hodos/blob/main/docs/brief.md)
- [Directions after 1.0](https://github.com/Ethan826/hodos/blob/main/docs/future-directions.md)
- [The Roadmaker artwork and how to export it](https://github.com/Ethan826/hodos/blob/main/docs/artwork/README.md)

## Development

Use Bun to install the pinned development dependencies and run the checks.

```sh
bun install --frozen-lockfile
bun run check
```

`bun run check` compiles the TypeScript and runs ESLint. It checks that nobody
has edited the copied files or the shared agent instructions, that each folder
in `src` imports only from the folders it may, and that the source has no
recursion. We can approve exceptions to that last rule, and there are none
today. Then the command runs the tests of these checks and the tests of the
library.

## License

[MIT](https://github.com/Ethan826/hodos/blob/main/LICENSE)
