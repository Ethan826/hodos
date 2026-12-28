# Examples

To run a program from this page, install Hodos and save the program as `try.mts`,
as the [README](../README.md#run-the-examples) describes. A program that
imports `hodos-path/effect`, `hodos-path/neverthrow`, or `hodos-path/fp-ts` also
needs that library.

## Put an uploaded file in its folder

The person who sends a file chooses its name, so we check the name with
`uploadSegment` before we add it to the folder. The second upload tries to leave
the folder, and Hodos refuses its name:

```ts
import { append, posix } from "hodos-path";

const uploads = posix.parse("abs", "dir", "/srv/uploads/");
const name = posix.uploadSegment("report.pdf");

console.log(posix.render(append(uploads, posix.file(name))));
console.log(posix.safeUploadSegment("../../etc/passwd"));
```

```text
/srv/uploads/report.pdf
{ success: false, error: { code: 'ForbiddenCharacter', index: 2 } }
```

The other programs on this page use a library for the results of functions that
can fail. Most tasks are written twice, once with
[Effect](https://effect.website) and once with
[neverthrow](https://github.com/supermacro/neverthrow). If a task can run on any
system, its function gets the path functions as an argument called `paths`, so it
works on both Linux and Windows.

With Effect:

```ts
import { Console, Effect, pipe, Result } from "effect";
import { append, Paths } from "hodos-path/effect";
import type { NativePaths } from "hodos-path/effect";

const uploadPath = (paths: NativePaths, filename: string) =>
  Result.gen(function* () {
    const uploads = yield* paths.directoryFrom(["uploads"]);
    const name = yield* paths.uploadSegment(filename);
    return yield* paths.render(append(uploads, paths.file(name)));
  });

const showUpload = (filename: string) =>
  pipe(
    Paths,
    Effect.map(paths => uploadPath(paths, filename)),
    Effect.flatMap(Effect.fromResult),
    Effect.catchTag("ForbiddenCharacter", ({ index }) =>
      Effect.succeed(`refused at character ${index}`),
    ),
    Effect.flatMap(Console.log),
  );

const onServer = Effect.provide(Paths.layerPosix);
await Effect.runPromise(pipe(showUpload("report.pdf"), onServer));
await Effect.runPromise(pipe(showUpload("../../etc/passwd"), onServer));
```

```text
uploads/report.pdf
refused at character 2
```

`catchTag` turns a `ForbiddenCharacter` into a message. Any other refusal is still
in the type of the program, as an error that nobody has handled yet.

With neverthrow:

```ts
import { Result } from "neverthrow";
import { append, posixPaths } from "hodos-path/neverthrow";
import type { NativePaths } from "hodos-path/neverthrow";

const uploadPath = (paths: NativePaths, filename: string) =>
  Result.combine([
    paths.directoryFrom(["uploads"]),
    paths.uploadSegment(filename),
  ])
    .map(([uploads, name]) => append(uploads, paths.file(name)))
    .andThen(paths.render);

console.log(uploadPath(posixPaths, "report.pdf"));
console.log(uploadPath(posixPaths, "../../etc/passwd"));
```

```text
Ok { value: 'uploads/report.pdf' }
Err { error: { code: 'ForbiddenCharacter', index: 2 } }
```

`Result.combine` gives both values, or the first refusal.

## Plan where to unpack an archive

An archive can contain a name such as `../.ssh/config`, and a program that follows
that name writes outside the folder. We read every entry as a relative path, and
report all the bad ones before we write a file.

The [zip format](https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT)
uses slashes on every system, as in `img/logo.png`. So we read each entry with
`posixPaths`, on Windows too, and write the result with `paths`. We read an entry
that ends in a slash, such as `img/`, as a folder.

With Effect:

```ts
import { Console, Effect, pipe, Result } from "effect";
import { append, Paths, posixPaths } from "hodos-path/effect";
import type { NativePaths } from "hodos-path/effect";

const targetOf = (paths: NativePaths, entry: string) =>
  Result.gen(function* () {
    const site = yield* paths.directoryFrom(["site"]);
    const endpoint = entry.endsWith("/") ? "dir" : "file";
    const inside = yield* posixPaths.parse("rel", endpoint, entry);
    return yield* paths.render(append(site, inside));
  });

const planExtraction = Effect.fn("planExtraction")(function* (
  entries: ReadonlyArray<string>,
) {
  const paths = yield* Paths;
  return yield* Effect.validate(entries, entry =>
    pipe(targetOf(paths, entry), Effect.fromResult),
  );
});

const show = (entries: ReadonlyArray<string>) =>
  pipe(
    planExtraction(entries),
    Effect.flatMap(Console.log),
    Effect.catch(Console.log),
  );

const good = ["index.html", "img/", "img/logo.png"];
const bad = ["../.ssh/config", "/etc/hosts"];
const onLinux = Effect.provide(Paths.layerPosix);
const onWindows = Effect.provide(Paths.layerWin32);
await Effect.runPromise(pipe(show(good), onLinux));
await Effect.runPromise(pipe(show(good), onWindows));
await Effect.runPromise(pipe(show(bad), onWindows));
```

```text
[ 'site/index.html', 'site/img/', 'site/img/logo.png' ]
[ 'site\\index.html', 'site\\img\\', 'site\\img\\logo.png' ]
[
  {
    _tag: 'InvalidName',
    position: 0,
    reason: { _tag: 'DotSegment', text: '..' }
  },
  { _tag: 'WrongAnchor', expected: 'rel' }
]
```

`Effect.validate` tries every entry and collects the failures.

With neverthrow:

```ts
import { Result } from "neverthrow";
import { append, posixPaths, win32Paths } from "hodos-path/neverthrow";
import type { NativePaths } from "hodos-path/neverthrow";

const endpointOf = (entry: string) => (entry.endsWith("/") ? "dir" : "file");

const targetOf = (paths: NativePaths, entry: string) =>
  Result.combine([
    paths.directoryFrom(["site"]),
    posixPaths.parse("rel", endpointOf(entry), entry),
  ])
    .map(([site, inside]) => append(site, inside))
    .andThen(paths.render)
    .mapErr(({ code }) => `${entry}: ${code}`);

const planExtraction = (paths: NativePaths, entries: ReadonlyArray<string>) =>
  Result.combineWithAllErrors(entries.map(entry => targetOf(paths, entry)));

const good = ["index.html", "img/", "img/logo.png"];
console.log(planExtraction(posixPaths, good));
console.log(planExtraction(win32Paths, good));
console.log(planExtraction(win32Paths, ["../.ssh/config", "/etc/hosts"]));
```

```text
Ok { value: [ 'site/index.html', 'site/img/', 'site/img/logo.png' ] }
Ok {
  value: [ 'site\\index.html', 'site\\img\\', 'site\\img\\logo.png' ]
}
Err {
  error: [ '../.ssh/config: InvalidName', '/etc/hosts: WrongAnchor' ]
}
```

`Result.combineWithAllErrors` collects the failures in neverthrow.

Both programs refuse `./index.html`, a spelling that `tar` writes when you archive
the folder `.`. To accept it, use `posixPaths.parseLenient`, which still refuses
`..`.

## Read paths from the configuration

A folder in a settings file is only text until something checks it. We want the
program to stop when it starts, and to say which setting is wrong.

With Effect:

```ts
import { Console, Effect, pipe, Schema } from "effect";
import { native, Paths } from "hodos-path/effect";

const Settings = Schema.Struct({
  dataFolder: native.PathFromString("abs", "dir"),
  logFile: native.PathFromString("abs", "file"),
});

const check = (input: unknown) =>
  pipe(
    Schema.decodeUnknownEffect(Settings)(input),
    Effect.as("the settings are valid"),
    Effect.catchTag("SchemaError", error => Effect.succeed(error.message)),
    Effect.flatMap(Console.log),
  );

const forLinux = { dataFolder: "/srv/data/", logFile: "/var/log/app.log" };
const forWindows = { dataFolder: "C:\\data\\", logFile: "C:\\logs\\app.log" };
const wrong = { dataFolder: "data/", logFile: "/var/log/app.log" };

const onLinux = Effect.provide(Paths.layerPosix);
const onWindows = Effect.provide(Paths.layerWin32);
await Effect.runPromise(pipe(check(forLinux), onLinux));
await Effect.runPromise(pipe(check(forWindows), onWindows));
await Effect.runPromise(pipe(check(wrong), onLinux));
```

```text
the settings are valid
the settings are valid
{"_tag":"WrongAnchor","expected":"abs"}
  at ["dataFolder"]
```

`native.PathFromString` is a schema, so the decoded settings contain paths that
Hodos has already checked. The schema uses the path functions of the layer that
you supply, so the same `Settings` reads Linux paths and Windows paths. `posix`,
`win32`, and `url` have a `PathFromString` too, which needs no layer.

With neverthrow:

```ts
import { Result } from "neverthrow";
import { posixPaths } from "hodos-path/neverthrow";
import type { NativePaths } from "hodos-path/neverthrow";

interface Input {
  readonly dataFolder: string;
  readonly logFile: string;
}

const readSettings = (paths: NativePaths, input: Input) =>
  Result.combineWithAllErrors([
    paths
      .parse("abs", "dir", input.dataFolder)
      .mapErr(({ code }) => `dataFolder: ${code}`),
    paths
      .parse("abs", "file", input.logFile)
      .mapErr(({ code }) => `logFile: ${code}`),
  ]).map(([dataFolder, logFile]) => ({ dataFolder, logFile }));

const good = { dataFolder: "/srv/data/", logFile: "/var/log/app.log" };
const bad = { dataFolder: "data/", logFile: "/var/log/" };
console.log(readSettings(posixPaths, good).isOk());
console.log(readSettings(posixPaths, bad));
```

```text
true
Err { error: [ 'dataFolder: WrongAnchor', 'logFile: WrongEndpoint' ] }
```

We add the name of the setting to each error ourselves. The second call has two
mistakes, and the result reports both.

## Find the file for a requested page

A web server gets a request for `/docs/caf%C3%A9/` and must find the file on its
disk. We read the address as a URL path, take the decoded names out of it, and make
a folder from them. The second address hides `..` in an escape.

With Effect:

```ts
import { Console, Effect, pipe, Result } from "effect";
import { append, Paths, segmentsOf, textOf, url } from "hodos-path/effect";
import type { NativePaths } from "hodos-path/effect";

const pageFor = (paths: NativePaths, pathname: string) =>
  Result.gen(function* () {
    const request = yield* url.parse("abs", "trailingSlash", pathname);
    const names = segmentsOf(request).map(textOf);
    const folder = yield* paths.directoryFrom(["site", ...names]);
    const index = yield* paths.segment("index.html");
    return yield* paths.render(append(folder, paths.file(index)));
  });

const serve = (pathname: string) =>
  pipe(
    Paths,
    Effect.map(paths => pageFor(paths, pathname)),
    Effect.flatMap(Effect.fromResult),
    Effect.catch(() => Effect.succeed("400 Bad Request")),
    Effect.flatMap(Console.log),
  );

const onServer = Effect.provide(Paths.layerPosix);
await Effect.runPromise(pipe(serve("/docs/caf%C3%A9/"), onServer));
await Effect.runPromise(pipe(serve("/docs/%2e%2e/%2e%2e/etc/"), onServer));
```

```text
site/docs/café/index.html
400 Bad Request
```

The server answers every refusal with the status 400.

With neverthrow:

```ts
import { Result } from "neverthrow";
import {
  append,
  posixPaths,
  segmentsOf,
  textOf,
  url,
} from "hodos-path/neverthrow";
import type { NativePaths } from "hodos-path/neverthrow";

const folderFor = (paths: NativePaths, pathname: string) =>
  url
    .parse("abs", "trailingSlash", pathname)
    .map(request => segmentsOf(request).map(textOf))
    .andThen(names => paths.directoryFrom(["site", ...names]));

const pageFor = (paths: NativePaths, pathname: string) =>
  Result.combine([folderFor(paths, pathname), paths.segment("index.html")])
    .map(([folder, index]) => append(folder, paths.file(index)))
    .andThen(paths.render);

console.log(pageFor(posixPaths, "/docs/caf%C3%A9/"));
console.log(pageFor(posixPaths, "/docs/%2e%2e/%2e%2e/etc/"));
```

```text
Ok { value: 'site/docs/café/index.html' }
Err { error: { code: 'InvalidEncoding', position: 1 } }
```

## Make a link from a title

A title can contain `?` and `%`, which have a special meaning in an address. `url`
escapes them when it writes the path.

With Effect:

```ts
import { Console, Effect, pipe, Result } from "effect";
import { append, url } from "hodos-path/effect";

const linkTo = (title: string) =>
  Result.gen(function* () {
    const downloads = yield* url.parse("abs", "trailingSlash", "/downloads/");
    const pdf = yield* url.extension("pdf");
    const name = yield* url.segment(title);
    const file = pipe(name, url.withExtension(pdf), url.file);
    return pipe(downloads, append(file), url.render);
  });

const showLink = (title: string) =>
  pipe(linkTo(title), Effect.fromResult, Effect.flatMap(Console.log));

await Effect.runPromise(showLink("What now? 50% off"));
```

```text
/downloads/What%20now%3F%2050%25%20off.pdf
```

With neverthrow:

```ts
import { Result } from "neverthrow";
import { append, url } from "hodos-path/neverthrow";

const linkTo = (title: string) =>
  Result.combine([
    url.parse("abs", "trailingSlash", "/downloads/"),
    url.extension("pdf").map(url.withExtension),
    url.segment(title),
  ]).map(([downloads, addPdf, name]) => {
    const file = url.file(addPdf(name));
    return url.render(append(downloads, file));
  });

console.log(linkTo("What now? 50% off"));
```

```text
Ok { value: '/downloads/What%20now%3F%2050%25%20off.pdf' }
```

## Copy a file to the same place in another folder

A backup has the same folders as the application. We read the file's path relative
to the application, and add that path to both folders. We use `parseLenient`,
because `paths.parse` accepts only backslashes between names on Windows. So the
text `users/ada.json` works on both systems.

With Effect:

```ts
import { Console, Effect, pipe, Result } from "effect";
import { append, Paths } from "hodos-path/effect";
import type { NativePaths } from "hodos-path/effect";

const copyPlan = (paths: NativePaths, text: string) =>
  Result.gen(function* () {
    const file = yield* paths.parseLenient("rel", "file", text);
    const app = yield* paths.directoryFrom(["app"]);
    const backup = yield* paths.directoryFrom(["backup"]);
    const from = yield* paths.render(append(app, file));
    const to = yield* paths.render(append(backup, file));
    return { from, to };
  });

const showPlan = (text: string) =>
  pipe(
    Paths,
    Effect.map(paths => copyPlan(paths, text)),
    Effect.flatMap(Effect.fromResult),
    Effect.flatMap(Console.log),
  );

const onLinux = Effect.provide(Paths.layerPosix);
const onWindows = Effect.provide(Paths.layerWin32);
await Effect.runPromise(pipe(showPlan("users/ada.json"), onLinux));
await Effect.runPromise(pipe(showPlan("users/ada.json"), onWindows));
```

```text
{ from: 'app/users/ada.json', to: 'backup/users/ada.json' }
{ from: 'app\\users\\ada.json', to: 'backup\\users\\ada.json' }
```

With neverthrow:

```ts
import { Result } from "neverthrow";
import { append, posixPaths, win32Paths } from "hodos-path/neverthrow";
import type { NativePaths } from "hodos-path/neverthrow";

const pathIn = (paths: NativePaths, folder: string, text: string) =>
  Result.combine([
    paths.directoryFrom([folder]),
    paths.parseLenient("rel", "file", text),
  ])
    .map(([directory, file]) => append(directory, file))
    .andThen(paths.render);

const copyPlan = (paths: NativePaths, text: string) =>
  Result.combine([
    pathIn(paths, "app", text),
    pathIn(paths, "backup", text),
  ]).map(([from, to]) => ({ from, to }));

console.log(copyPlan(posixPaths, "users/ada.json"));
console.log(copyPlan(win32Paths, "users/ada.json"));
```

```text
Ok {
  value: { from: 'app/users/ada.json', to: 'backup/users/ada.json' }
}
Ok {
  value: { from: 'app\\users\\ada.json', to: 'backup\\users\\ada.json' }
}
```

## Refuse a file on the network

If a Windows program opens a path that a user typed, Windows can contact another
computer. `rootOf` says where the path starts. This program is only for Windows,
so it uses `win32` directly.

With Effect:

```ts
import { Console, Data, Effect, pipe, Result } from "effect";
import { win32 } from "hodos-path/effect";
import type { Path } from "hodos-path/effect";

class OnTheNetwork extends Data.TaggedError("OnTheNetwork")<{
  readonly server: string;
}> {}

const refuseShare = (path: Path<"win32", "abs", "file">) => {
  const root = win32.rootOf(path);
  return root.kind === "share"
    ? Result.fail(new OnTheNetwork({ server: root.server }))
    : Result.succeed(path);
};

const openable = (typed: string) =>
  pipe(
    win32.parse("abs", "file", typed),
    Result.flatMap(refuseShare),
    Result.map(win32.render),
  );

const show = (typed: string) =>
  pipe(
    openable(typed),
    Effect.fromResult,
    Effect.catchTag("OnTheNetwork", ({ server }) =>
      Effect.succeed(`refused: on ${server}`),
    ),
    Effect.flatMap(Console.log),
  );
await Effect.runPromise(show("C:\\docs\\plan.txt"));
await Effect.runPromise(show("\\\\evil.example\\docs\\plan.txt"));
```

```text
C:\docs\plan.txt
refused: on evil.example
```

`OnTheNetwork` is an error that the program defines. Its type appears beside the
errors of Hodos.

With neverthrow:

```ts
import { err, ok } from "neverthrow";
import { win32 } from "hodos-path/neverthrow";
import type { Path } from "hodos-path/neverthrow";

const refuseShare = (path: Path<"win32", "abs", "file">) => {
  const root = win32.rootOf(path);
  return root.kind === "share"
    ? err({ code: "OnTheNetwork", server: root.server })
    : ok(path);
};

const openable = (typed: string) =>
  win32.parse("abs", "file", typed).andThen(refuseShare).map(win32.render);

console.log(openable("C:\\docs\\plan.txt"));
console.log(openable("\\\\evil.example\\docs\\plan.txt"));
```

```text
Ok { value: 'C:\\docs\\plan.txt' }
Err { error: { code: 'OnTheNetwork', server: 'evil.example' } }
```

## File a report in a customer's folder, if there is a customer

Each customer has a folder for its sales report. The report on all customers has
no such folder. `paths.empty` is a directory with no names in it, so when
`reportPath` appends the file to it, the result is only the file.

With Effect:

```ts
import { Console, Effect, Option, pipe, Result } from "effect";
import { append, Paths } from "hodos-path/effect";
import type { NativePaths } from "hodos-path/effect";

const customerFolder = (paths: NativePaths, customer: Option.Option<string>) =>
  Option.match(customer, {
    onNone: () => Result.succeed(paths.empty),
    onSome: name => paths.directoryFrom([name]),
  });

const reportPath = (paths: NativePaths, customer: Option.Option<string>) =>
  Result.gen(function* () {
    const folder = yield* customerFolder(paths, customer);
    const file = yield* paths.parse("rel", "file", "sales.csv");
    return yield* paths.render(append(folder, file));
  });

const showReport = (customer: Option.Option<string>) =>
  pipe(
    Paths,
    Effect.map(paths => reportPath(paths, customer)),
    Effect.flatMap(Effect.fromResult),
    Effect.flatMap(Console.log),
  );

const onServer = Effect.provide(Paths.layerPosix);
await Effect.runPromise(pipe(showReport(Option.some("acme")), onServer));
await Effect.runPromise(pipe(showReport(Option.none()), onServer));
```

```text
acme/sales.csv
sales.csv
```

With neverthrow:

```ts
import { ok, Result } from "neverthrow";
import { append, posixPaths } from "hodos-path/neverthrow";
import type { NativePaths } from "hodos-path/neverthrow";

const customerFolder = (paths: NativePaths, customer: string | undefined) =>
  customer === undefined ? ok(paths.empty) : paths.directoryFrom([customer]);

const reportPath = (paths: NativePaths, customer?: string) =>
  Result.combine([
    customerFolder(paths, customer),
    paths.parse("rel", "file", "sales.csv"),
  ])
    .map(([folder, file]) => append(folder, file))
    .andThen(paths.render);

console.log(reportPath(posixPaths, "acme"));
console.log(reportPath(posixPaths));
```

```text
Ok { value: 'acme/sales.csv' }
Ok { value: 'sales.csv' }
```

## Supply the path functions with an fp-ts `Reader`

This program uses [fp-ts](https://github.com/gcanti/fp-ts). In fp-ts, a `Reader`
is a function that takes its environment as an argument. `native.render` returns
one, because it needs to know how the system writes a path. `PosixPathsProvider`
and `Win32PathsProvider` are the environments that say so:

```ts
import * as E from "fp-ts/lib/Either.js";
import * as RE from "fp-ts/lib/ReaderEither.js";
import { pipe } from "fp-ts/lib/function.js";
import {
  append,
  native,
  PosixPathsProvider,
  Win32PathsProvider,
} from "hodos-path/fp-ts";

const profileFile = (filename: string) =>
  pipe(
    E.Do,
    E.apSW("users", native.directoryFrom(["users"])),
    E.apSW("name", native.segment(filename)),
    E.map(({ users, name }) => append(users, native.file(name))),
  );

const profilePath = (filename: string) =>
  pipe(profileFile(filename), RE.fromEither, RE.flatMap(native.render));

console.log(profilePath("ada.json")(PosixPathsProvider));
console.log(profilePath("ada.json")(Win32PathsProvider));
```

```text
{ _tag: 'Right', right: 'users/ada.json' }
{ _tag: 'Right', right: 'users\\ada.json' }
```

If your program has other services, spread a provider into the same object as
theirs.

Import from `fp-ts/lib/Either.js` and its neighbors, as above. Node cannot load
`fp-ts/Either`, although TypeScript accepts it.
