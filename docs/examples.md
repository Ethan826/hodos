# Examples

Each of the first eight tasks is written twice, once with
[Effect](https://effect.website) and once with
[neverthrow](https://github.com/supermacro/neverthrow). The last example uses
[fp-ts](https://github.com/gcanti/fp-ts). To run a program from this page, build
Hodos as the [README](../README.md#status-and-installation) describes, and save
the program as `try.ts` in the top folder.

Most of the programs have the same three parts. A function gets the path
functions as an argument, called `paths`, and returns a `Result`. A second
function prints that result. The last few lines are the setup, which chooses the
system and the folders. Only the setup says that a program runs on Linux.

## Put an uploaded file in its folder

The person who sends a file chooses its name, so we check the name with
`uploadSegment` before we add it to the folder. The second upload tries to leave
the folder.

With Effect:

```ts
import { Console, Effect, pipe, Result } from "effect";
import { posixPaths } from "hodos-path";
import { append, Paths } from "hodos-path/effect";
import type { NativePaths, Path } from "hodos-path/effect";

type Folder = Path<"native", "abs", "dir">;

const uploadPath = (paths: NativePaths, uploads: Folder, filename: string) =>
  pipe(
    paths.uploadSegment(filename),
    Result.map(paths.file),
    Result.map(file => append(uploads, file)),
    Result.flatMap(paths.render),
  );

const showUpload = (uploads: Folder, filename: string) =>
  pipe(
    Paths,
    Effect.map(paths => uploadPath(paths, uploads, filename)),
    Effect.flatMap(Effect.fromResult),
    Effect.catchTag("ForbiddenCharacter", ({ index }) =>
      Effect.succeed(`refused at character ${index}`),
    ),
    Effect.flatMap(Console.log),
  );

const uploads = posixPaths.parse("abs", "dir", "/srv/uploads/");
const onServer = Effect.provide(Paths.layerPosix);
await Effect.runPromise(pipe(showUpload(uploads, "report.pdf"), onServer));
await Effect.runPromise(
  pipe(showUpload(uploads, "../../etc/passwd"), onServer),
);
```

```text
/srv/uploads/report.pdf
refused at character 2
```

`catchTag` turns a `ForbiddenCharacter` into a message. Any other refusal is still
in the type of the program, as a failure that nobody has dealt with yet.

With neverthrow:

```ts
import { append, posixPaths } from "hodos-path/neverthrow";
import type { NativePaths, Path } from "hodos-path/neverthrow";

type Folder = Path<"native", "abs", "dir">;

const uploadPath = (paths: NativePaths, uploads: Folder, filename: string) =>
  paths
    .uploadSegment(filename)
    .map(paths.file)
    .map(file => append(uploads, file))
    .andThen(paths.render);

const uploads = posixPaths.parse("abs", "dir", "/srv/uploads/");
console.log(
  uploads.andThen(folder => uploadPath(posixPaths, folder, "report.pdf")),
);
console.log(
  uploads.andThen(folder => uploadPath(posixPaths, folder, "../../etc/passwd")),
);
```

```text
Ok { value: '/srv/uploads/report.pdf' }
Err { error: { code: 'ForbiddenCharacter', index: 2 } }
```

Each step runs only if the one before it gave an `Ok`. The setup returns a
`Result` too, because its folder is also text until `parse` checks it.

## Plan where to unpack an archive

An archive can contain a name such as `../.ssh/config`, and a program that follows
that name writes outside the folder. We read every entry as a relative path, and
report all the bad ones before we write anything.

With Effect:

```ts
import { Console, Effect, pipe, Result } from "effect";
import { posixPaths } from "hodos-path";
import { append, Paths } from "hodos-path/effect";
import type { NativePaths, Path } from "hodos-path/effect";

type Folder = Path<"native", "abs", "dir">;

const targetIn = (paths: NativePaths, folder: Folder) => (entry: string) =>
  pipe(
    paths.parse("rel", "file", entry),
    Result.map(file => append(folder, file)),
    Result.flatMap(paths.render),
    Result.mapError(fault => ({ entry, fault })),
  );

const planExtraction = Effect.fn("planExtraction")(function* (
  folder: Folder,
  entries: ReadonlyArray<string>,
) {
  const paths = yield* Paths;
  const target = targetIn(paths, folder);
  return yield* Effect.validate(entries, entry =>
    Effect.fromResult(target(entry)),
  );
});

const show = (folder: Folder, entries: ReadonlyArray<string>) =>
  pipe(
    planExtraction(folder, entries),
    Effect.flatMap(Console.log),
    Effect.catch(Console.log),
  );

const site = posixPaths.parse("abs", "dir", "/srv/site/");
const onServer = Effect.provide(Paths.layerPosix);
await Effect.runPromise(
  pipe(show(site, ["index.html", "img/logo.png"]), onServer),
);
await Effect.runPromise(
  pipe(show(site, ["index.html", "../.ssh/config", "/etc/hosts"]), onServer),
);
```

```text
[ '/srv/site/index.html', '/srv/site/img/logo.png' ]
[
  {
    entry: '../.ssh/config',
    fault: { _tag: 'InvalidName', position: 0, reason: [Object] }
  },
  {
    entry: '/etc/hosts',
    fault: { _tag: 'WrongAnchor', expected: 'rel' }
  }
]
```

`Effect.validate` tries every entry and collects the failures.

With neverthrow:

```ts
import { Result } from "neverthrow";
import { append, posixPaths } from "hodos-path/neverthrow";
import type { NativePaths, Path } from "hodos-path/neverthrow";

type Folder = Path<"native", "abs", "dir">;

const targetIn = (paths: NativePaths, folder: Folder) => (entry: string) =>
  paths
    .parse("rel", "file", entry)
    .map(file => append(folder, file))
    .andThen(paths.render)
    .mapErr(({ code }) => `${entry}: ${code}`);

const planExtraction = (
  paths: NativePaths,
  folder: Folder,
  entries: ReadonlyArray<string>,
) => Result.combineWithAllErrors(entries.map(targetIn(paths, folder)));

const site = posixPaths.parse("abs", "dir", "/srv/site/");
const good = ["index.html", "img/logo.png"];
const bad = ["index.html", "../.ssh/config", "/etc/hosts"];
console.log(site.andThen(folder => planExtraction(posixPaths, folder, good)));
console.log(site.andThen(folder => planExtraction(posixPaths, folder, bad)));
```

```text
Ok { value: [ '/srv/site/index.html', '/srv/site/img/logo.png' ] }
Err {
  error: [ '../.ssh/config: InvalidName', '/etc/hosts: WrongAnchor' ]
}
```

`Result.combineWithAllErrors` collects the failures in neverthrow.

## Read paths from the configuration

A web application can have a setting for the path that all its pages start with,
and another for the page that a monitor requests to see whether the application is
running. If either setting is wrong, we want the application to stop when it
starts and say which one.

With Effect:

```ts
import { Console, Effect, pipe, Schema } from "effect";
import { url } from "hodos-path/effect";

const Settings = Schema.Struct({
  basePath: url.PathFromString("abs", "trailingSlash"),
  healthCheck: url.PathFromString("abs", "noTrailingSlash"),
});

const show = (input: unknown) =>
  pipe(
    Schema.decodeUnknownEffect(Settings)(input),
    Effect.map(({ basePath }) => "serving " + url.render(basePath)),
    Effect.catchTag("SchemaError", error => Effect.succeed(error.message)),
    Effect.flatMap(Console.log),
  );

await Effect.runPromise(show({ basePath: "/app/", healthCheck: "/health" }));
await Effect.runPromise(show({ basePath: "app/", healthCheck: "/health" }));
```

```text
serving /app/
{"_tag":"WrongAnchor","expected":"abs"}
  at ["basePath"]
```

`url.PathFromString` is a schema, so the decoded settings contain paths that Hodos
has already checked.

With neverthrow:

```ts
import { Result } from "neverthrow";
import { url } from "hodos-path/neverthrow";

interface Input {
  readonly basePath: string;
  readonly healthCheck: string;
}

const readSettings = (input: Input) =>
  Result.combineWithAllErrors([
    url
      .parse("abs", "trailingSlash", input.basePath)
      .mapErr(({ code }) => `basePath: ${code}`),
    url
      .parse("abs", "noTrailingSlash", input.healthCheck)
      .mapErr(({ code }) => `healthCheck: ${code}`),
  ]).map(([basePath, healthCheck]) => ({ basePath, healthCheck }));

console.log(readSettings({ basePath: "/app/", healthCheck: "/health" }).isOk());
console.log(readSettings({ basePath: "app/", healthCheck: "/health/" }));
```

```text
true
Err {
  error: [ 'basePath: WrongAnchor', 'healthCheck: WrongEndpoint' ]
}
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
import { posixPaths } from "hodos-path";
import { append, Paths, segmentsOf, textOf, url } from "hodos-path/effect";
import type { NativePaths, Path } from "hodos-path/effect";

type Folder = Path<"native", "abs", "dir">;

const pageIn = (paths: NativePaths, site: Folder, pathname: string) =>
  Result.gen(function* () {
    const request = yield* url.parse("abs", "trailingSlash", pathname);
    const names = segmentsOf(request).map(textOf);
    const folder = yield* paths.directoryFrom(names);
    const index = yield* paths.segment("index.html");
    const page = pipe(site, append(folder), append(paths.file(index)));
    return yield* paths.render(page);
  });

const serve = (site: Folder, pathname: string) =>
  pipe(
    Paths,
    Effect.map(paths => pageIn(paths, site, pathname)),
    Effect.flatMap(Effect.fromResult),
    Effect.catch(() => Effect.succeed("400 Bad Request")),
    Effect.flatMap(Console.log),
  );

const site = posixPaths.parse("abs", "dir", "/srv/site/");
const onServer = Effect.provide(Paths.layerPosix);
await Effect.runPromise(pipe(serve(site, "/docs/caf%C3%A9/"), onServer));
await Effect.runPromise(
  pipe(serve(site, "/docs/%2e%2e/%2e%2e/etc/"), onServer),
);
```

```text
/srv/site/docs/café/index.html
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
import type { NativePaths, Path } from "hodos-path/neverthrow";

type Folder = Path<"native", "abs", "dir">;

const folderFor = (paths: NativePaths, pathname: string) =>
  url
    .parse("abs", "trailingSlash", pathname)
    .map(request => segmentsOf(request).map(textOf))
    .andThen(paths.directoryFrom);

const pageIn = (paths: NativePaths, site: Folder, pathname: string) =>
  Result.combine([folderFor(paths, pathname), paths.segment("index.html")])
    .map(([names, index]) => {
      const folder = append(site, names);
      return append(folder, paths.file(index));
    })
    .andThen(paths.render);

const site = posixPaths.parse("abs", "dir", "/srv/site/");
const good = "/docs/caf%C3%A9/";
const bad = "/docs/%2e%2e/%2e%2e/etc/";
console.log(site.andThen(folder => pageIn(posixPaths, folder, good)));
console.log(site.andThen(folder => pageIn(posixPaths, folder, bad)));
```

```text
Ok { value: '/srv/site/docs/café/index.html' }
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

A backup has the same folders as the original. We read the relative path once and
add it to both.

With Effect:

```ts
import { Console, Effect, pipe, Result } from "effect";
import { posixPaths } from "hodos-path";
import { append, Paths } from "hodos-path/effect";
import type { NativePaths, Path } from "hodos-path/effect";

interface Folders {
  readonly source: Path<"native", "abs", "dir">;
  readonly backup: Path<"native", "abs", "dir">;
}

const copyPlan = (paths: NativePaths, folders: Folders, text: string) =>
  Result.gen(function* () {
    const file = yield* paths.parse("rel", "file", text);
    const from = yield* paths.render(append(folders.source, file));
    const to = yield* paths.render(append(folders.backup, file));
    return { from, to };
  });

const showPlan = (folders: Folders, text: string) =>
  pipe(
    Paths,
    Effect.map(paths => copyPlan(paths, folders, text)),
    Effect.flatMap(Effect.fromResult),
    Effect.flatMap(Console.log),
  );

const folders = {
  source: posixPaths.parse("abs", "dir", "/srv/app/"),
  backup: posixPaths.parse("abs", "dir", "/mnt/backup/"),
};
await Effect.runPromise(
  pipe(
    showPlan(folders, "data/users/ada.json"),
    Effect.provide(Paths.layerPosix),
  ),
);
```

```text
{
  from: '/srv/app/data/users/ada.json',
  to: '/mnt/backup/data/users/ada.json'
}
```

With neverthrow:

```ts
import { Result } from "neverthrow";
import { append, posixPaths } from "hodos-path/neverthrow";
import type { NativePaths, Path } from "hodos-path/neverthrow";

interface Folders {
  readonly source: Path<"native", "abs", "dir">;
  readonly backup: Path<"native", "abs", "dir">;
}

const copyPlan = (paths: NativePaths, folders: Folders, text: string) =>
  paths
    .parse("rel", "file", text)
    .andThen(file =>
      Result.combine([
        paths.render(append(folders.source, file)),
        paths.render(append(folders.backup, file)),
      ]).map(([from, to]) => ({ from, to })),
    );

const folders = Result.combine([
  posixPaths.parse("abs", "dir", "/srv/app/"),
  posixPaths.parse("abs", "dir", "/mnt/backup/"),
]).map(([source, backup]) => ({ source, backup }));

console.log(
  folders.andThen(at => copyPlan(posixPaths, at, "data/users/ada.json")),
);
```

```text
Ok {
  value: {
    from: '/srv/app/data/users/ada.json',
    to: '/mnt/backup/data/users/ada.json'
  }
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

## File a report by month, with an optional customer

Reports for a customer go in a folder with the customer's name, and our own go in
the folder above. `paths.empty` is a directory without names. When you append to
it, you get back the path that you appended, so `reportIn` needs no special case for
our own reports.

With Effect:

```ts
import { Console, Effect, Option, pipe, Result } from "effect";
import { posixPaths } from "hodos-path";
import { append, Paths } from "hodos-path/effect";
import type { NativePaths, Path } from "hodos-path/effect";

interface Report {
  readonly customer: Option.Option<string>;
  readonly year: string;
  readonly month: string;
}

const customerFolder = (paths: NativePaths, customer: Option.Option<string>) =>
  Option.match(customer, {
    onNone: () => Result.succeed(paths.empty),
    onSome: name => paths.directoryFrom([name]),
  });

const reportIn = (paths: NativePaths, { customer, year, month }: Report) =>
  Result.gen(function* () {
    const owner = yield* customerFolder(paths, customer);
    const period = yield* paths.directoryFrom([year, month]);
    const csv = yield* paths.extension("csv");
    const sales = yield* paths.segment("sales");
    const file = pipe(sales, paths.withExtension(csv), paths.file);
    return pipe(owner, append(period), append(file));
  });

const showReport = Effect.fn("showReport")(function* (
  reports: Path<"native", "abs", "dir">,
  report: Report,
) {
  const paths = yield* Paths;
  const result = pipe(
    reportIn(paths, report),
    Result.map(file => append(reports, file)),
    Result.flatMap(paths.render),
  );
  const text = yield* Effect.fromResult(result);
  yield* Console.log(text);
});

const reports = posixPaths.parse("abs", "dir", "/srv/reports/");
const december = { year: "2026", month: "12" };
const forAcme = { ...december, customer: Option.some("acme") };
const forUs = { ...december, customer: Option.none() };
const onServer = Effect.provide(Paths.layerPosix);
await Effect.runPromise(pipe(showReport(reports, forAcme), onServer));
await Effect.runPromise(pipe(showReport(reports, forUs), onServer));
```

```text
/srv/reports/acme/2026/12/sales.csv
/srv/reports/2026/12/sales.csv
```

With neverthrow:

```ts
import { ok, Result } from "neverthrow";
import { append, posixPaths } from "hodos-path/neverthrow";
import type { NativePaths, Path } from "hodos-path/neverthrow";

interface Report {
  readonly customer?: string;
  readonly year: string;
  readonly month: string;
}

const customerFolder = (paths: NativePaths, customer: string | undefined) =>
  customer === undefined ? ok(paths.empty) : paths.directoryFrom([customer]);

const reportIn = (paths: NativePaths, { customer, year, month }: Report) =>
  Result.combine([
    customerFolder(paths, customer),
    paths.directoryFrom([year, month]),
    paths.extension("csv").map(paths.withExtension),
    paths.segment("sales"),
  ]).map(([owner, period, addCsv, sales]) => {
    const folder = append(owner, period);
    return append(folder, paths.file(addCsv(sales)));
  });

const reportPath = (
  paths: NativePaths,
  reports: Path<"native", "abs", "dir">,
  report: Report,
) =>
  reportIn(paths, report)
    .map(file => append(reports, file))
    .andThen(paths.render);

const reports = posixPaths.parse("abs", "dir", "/srv/reports/");
const forAcme = { customer: "acme", year: "2026", month: "12" };
const forUs = { year: "2026", month: "12" };
console.log(reports.andThen(at => reportPath(posixPaths, at, forAcme)));
console.log(reports.andThen(at => reportPath(posixPaths, at, forUs)));
```

```text
Ok { value: '/srv/reports/acme/2026/12/sales.csv' }
Ok { value: '/srv/reports/2026/12/sales.csv' }
```

## Supply the path functions with an fp-ts `Reader`

In fp-ts, a `Reader` is a function that takes its environment as an argument. The
environment here is an object with everything that the program needs: the path
functions, the data folder and a way to write files. `PosixPathsProvider` and
`Win32PathsProvider` contain the path functions, so you can spread either one into
the object. If a part is missing, the program does not compile.

```ts
import * as E from "fp-ts/lib/Either.js";
import * as RTE from "fp-ts/lib/ReaderTaskEither.js";
import type * as T from "fp-ts/lib/Task.js";
import { pipe } from "fp-ts/lib/function.js";
import { posixPaths, win32Paths } from "hodos-path";
import {
  append,
  native,
  PosixPathsProvider,
  Win32PathsProvider,
} from "hodos-path/fp-ts";
import type { Path } from "hodos-path/fp-ts";

interface FileService {
  readonly writeFile: (path: string, text: string) => T.Task<void>;
}
interface DataFolder {
  readonly dataFolder: Path<"native", "abs", "dir">;
}

const profileFile = (username: string) =>
  pipe(
    E.Do,
    E.apSW("users", native.directoryFrom(["users"])),
    E.apSW("name", native.segment(username)),
    E.apSW("json", native.extension("json")),
    E.map(({ users, name, json }) => {
      const file = pipe(name, native.withExtension(json), native.file);
      return append(users, file);
    }),
  );

const profilePath = (username: string) =>
  pipe(
    RTE.asks(({ dataFolder }: DataFolder) => dataFolder),
    RTE.flatMapEither(folder =>
      pipe(
        profileFile(username),
        E.map(file => append(folder, file)),
      ),
    ),
    RTE.flatMapReaderEither(native.render),
  );

const saveProfile = (username: string, profile: string) =>
  pipe(
    profilePath(username),
    RTE.flatMapReaderTask(
      path =>
        ({ writeFile }: FileService) =>
          writeFile(path, profile),
    ),
  );

const PrintingFiles: FileService = {
  writeFile: path => () => Promise.resolve(console.log(path)),
};
const server = {
  ...PosixPathsProvider,
  ...PrintingFiles,
  dataFolder: posixPaths.parse("abs", "dir", "/srv/app/data/"),
};
const desktop = {
  ...Win32PathsProvider,
  ...PrintingFiles,
  dataFolder: win32Paths.parse("abs", "dir", "C:\\app\\data\\"),
};

await saveProfile("ada", "{}")(server)();
await saveProfile("ada", "{}")(desktop)();
console.log(await saveProfile("ada/settings", "{}")(server)());
```

```text
/srv/app/data/users/ada.json
C:\app\data\users\ada.json
{ _tag: 'Left', left: { _tag: 'ForbiddenCharacter', index: 3 } }
```

Import from `fp-ts/lib/Either.js` and its neighbors, as above. Node cannot load
`fp-ts/Either`, although TypeScript accepts it.
