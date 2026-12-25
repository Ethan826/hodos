# E01 design: adapters for Effect, fp-ts and neverthrow

On 2026-12-24 the owner moved the adapters into 1.0. A working spike is in `2026-12-24-e01-adapters-spike.patch` beside this page. It applies to the
commit that holds the task, with `git apply`. This page says what the spike does, and the task says what is unfinished in it.

## What a user gets

Each library has an entry of its own. The main entry needs none of them.

| Entry | A function that can fail returns | A failure has | The path service |
| --- | --- | --- | --- |
| `hodos-path/effect` | Effect's `Result` | `_tag` | `Paths`, a `Context.Service`, with `Paths.layerPosix` and `Paths.layerWin32` |
| `hodos-path/fp-ts` | `Either` | `_tag` | `PathsService`, with `PosixPathsProvider` and `Win32PathsProvider` |
| `hodos-path/neverthrow` | neverthrow's `Result` | `code` | `NativePaths`, with `posixPaths` and `win32Paths` |

Every entry has `posix`, `win32` and `url`, with the names of the main entry and without the `safe` forms: `segment`, `uploadSegment`, `extension`,
`directoryFrom`, `parse`, `parseLenient`, and `win32.share`. The functions that cannot fail are the core's own. `render` on `posix`, `win32` and
`url` returns text, as in the main entry. Writing a native path returns a result.

## The exact names

These lists are closed. `test/facade/adapter-exports.test.ts` in the spike holds the values to them.

| Where | Values |
| --- | --- |
| Every entry | `anchorOf`, `append`, `endpointOf`, `equals`, `segmentsOf`, `targetOf`, `textOf`, `posix`, `win32`, `url` |
| Effect, also | `Paths`, `posixPaths`, `win32Paths` |
| fp-ts, also | `native`, `PosixPathsProvider`, `Win32PathsProvider` |
| neverthrow, also | `posixPaths`, `win32Paths` |
| `posix`, `win32` and `url` of every entry | `directory`, `directoryFrom`, `empty`, `extension`, `file`, `parse`, `parseLenient`, `render`, `segment`, `uploadSegment`, `withExtension` |
| `posix`, also | `fromWin32`, `root` |
| `win32`, also | `drive`, `rootOf`, `share` |
| `url`, also | `root` |
| Those three for Effect, also | `PathFromString`, `ReducerAppend`, `SegmentFromString` |
| Those three for fp-ts, also | `EqPath`, `MonoidDirectory` |
| `native` for fp-ts | The common list, `rootOf`, `EqPath` and `MonoidDirectory` |
| `NativePaths` for Effect and neverthrow | The common list and `rootOf`. Effect's has `ReducerAppend` too |

Every entry exports the types of the main entry, except `Constructors`, `RootedConstructors` and `SafeResult`. The failure types keep their names. For Effect
and fp-ts they have `_tag`, and for neverthrow `code`. fp-ts has `PathsService` in place of `NativePaths`. Effect also exports the types `PathFromString` and
`SegmentFromString`.

## Effect

The owner settled this part on 2026-12-22. `PathFromString` and `SegmentFromString` are schemas, and `ReducerAppend` joins relative directories. A
program asks for `Paths` and names no system:

```ts
const paths = yield* Paths;
const name = yield* Effect.fromResult(paths.segment(username));
```

`posixPaths` and `win32Paths` are the same services as plain values.

The two layers are static members of `Paths`, the usual form in Effect. A program that uses `Paths` therefore bundles the readers of both systems, which is a few
kilobytes. The plain values bundle one each.

Effect's own declarations mention types such as `ReadableStream` and `AbortSignal`. So a user of this entry needs the types of Node or of the DOM, as every user of
Effect does. In this repository `src/facade/effect` is checked by `test/tsconfig.json`, which has the types of Node, and the root project leaves it out.

There is no schema for a native path, because reading one depends on the system.

> Changed on 2026-12-25 by [E02](2026-12-25-e02-native-schemas-task.md). The Effect entry has a namespace `native` with `PathFromString`, which asks for
> `Paths`, and `SegmentFromString`. They are additions to the lists above.

## fp-ts

This follows the owner's repository [onion-fp-ts](https://github.com/Ethan826/onion-fp-ts). The implementation is behind a private symbol, so a program
can spread several services into one object of dependencies. Only `native.parse`, `native.parseLenient` and `native.render` depend on the system, so only
they return a `ReaderEither<PathsService, Failure, Value>`. The names of a native path follow the same rules everywhere, and `native.segment` returns a
plain `Either`. `MonoidDirectory` and `EqPath` are values of fp-ts's own interfaces.

Every reader takes its text last, as in `pipe(text, posix.parse("abs", "file"))`. That is the custom in fp-ts, and it differs from the main entry, where the text
is the third argument.

The adapter defines no type constructor, so it adds nothing to fp-ts's global registry of types. It imports `fp-ts/lib/Either.js` and its neighbors. Node
cannot load `fp-ts/Either`, although TypeScript accepts it.

## neverthrow

This follows the owner's article on [dependency inversion](https://ethankent.dev/posts/dependency_inversion/): the service is a plain interface, and a
function takes it as an argument.

## One core

A path has a private key, so two copies of the core would refuse each other's paths. `tsc` builds the four entries file by file, and they share the modules
of the core. `package.json` lists each entry in `exports`, and each library as an optional peer.

## What was tried

On 2026-12-24, with effect 4.2.1, fp-ts 2.16.11 and neverthrow 8.2.0:

- An example that saves a user's profile runs on both systems with each adapter. The compiler refuses the fp-ts program without `PathsService`.
- On 1,000 random texts, each adapter gives the answers of the main entry. The test covers `segment`, `uploadSegment` and `extension` on every target,
  `posix.parse`, and the native readers and writers of both systems.
- The packed library works when none of the three libraries is installed. Importing an adapter then fails with `ERR_MODULE_NOT_FOUND`. When they are
  installed, one path can have parts that the main entry and all three adapters made.
- The layer gate refuses an import of an adapter by the main entry.
