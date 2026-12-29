# The public API: results and throwing functions

This is the design for [A03](2026-12-23-a03-public-api-task.md), the public side of
Hodos 1.0. The coordinator tried it on `main` before the task review (see "What the trials
showed"). The task has the real code written afresh.

## What a caller sees

```ts
type SafeResult<Data, Failure> =
  | { readonly success: true; readonly data: Data }
  | { readonly success: false; readonly error: Failure }

const path = win32.parse("abs", "file", text)      // a path, or it throws
const result = win32.safeParse("abs", "file", text) // a SafeResult
```

| Throws | Returns a `SafeResult` | Success | Failure |
| --- | --- | --- | --- |
| `parse(anchor, endpoint, text)` | `safeParse` | `Path<T, A, E>` | `InvalidPath<T>` |
| `parseLenient(anchor, endpoint, text)` | `safeParseLenient` | `Path<T, A, E>` | `InvalidPath<T>` |
| `segment(text)` | `safeSegment` | `Segment<T>` | `InvalidSegment<T>` |
| `directoryFrom(texts)` | `safeDirectoryFrom` | `Path<T, "rel", DirectoryEndpoint<T>>` | `InvalidText<T>` |
| `win32.share(server, name)` | `win32.safeShare` | `Path<"win32", "abs", "dir">` | `InvalidShare` |

`A` and `E` are type parameters, so `win32.parse("abs", "file", text)` has the type
`Path<"win32", "abs", "file">`. The functions that cannot fail do not change:
`directory`, `file`, `empty`, `root`, `drive`, `render`, `fromWin32`, `append`,
`equals`, `win32.rootOf` and the readers of a path.

The four failure types keep their public names. In each one `_tag` becomes `code`,
inside `reason` too. One type changes further: the core's `InvalidText` has no `_tag`, only
`position` and `reason`, and its public form gains `code: "InvalidName"`. That is the public form
of the `InvalidName` variant of `InvalidPath`, so one function in `public-failure.ts` makes both.
Nothing else changes:

```ts
{ code: "InvalidName", position: 1, reason: { code: "DotSegment", text: ".." } }
```

The type `Result` leaves the public exports, and `SafeResult` joins them. The public types `Constructors` and
`RootedConstructors` describe the new functions.

### The thrown error

A plain `Error`. Its `cause` is the same value as `error` in the result. Its message
lists the codes, for example `Hodos refused the input: InvalidName, DotSegment`.

Neither the message nor the cause holds the caller's text. A name can be private, and
messages reach logs. The one text a failure holds is `.` or `..`. Zod does the same:
"By default, Zod does not include input data in issues. This is to prevent
unintentional logging of potentially sensitive input data"
([error customization](https://zod.dev/error-customization)).

## Where each piece lives

| Piece | File | Why there |
| --- | --- | --- |
| `_tag` to `code`, and the type `Coded` | `src/format/public-failure.ts` | It writes the core's failure in the form that callers read. The owner decided on Format on 2026-12-22. The lint lets only Domain and Features read `_tag`, so this one named file gets an exception. |
| The message | `src/format/failure-message.ts` | It turns a value into text. |
| `SafeResult`, `toSafe`, `safeReader` | `src/facade/safe-result.ts` | It changes the shape of a value and decides nothing. |
| `dataOrThrow`, `throwingReader` | `src/facade/throwing.ts` | The one file that may throw. |
| Public constructor types | `src/facade/constructors.ts` | Types only. |
| The pairs | `src/facade/posix.ts`, `win32.ts`, `url.ts` | One line of wiring for each function. |

Each throwing function is made from its safe form, so the two cannot disagree. The
core still returns its own `Result` with `_tag`, and an Effect adapter can read that
without touching any of these files. `append` and `render` are untouched.

On the owner's question of whether wrappers are cheap: in the trial, a new result
shape touches `safe-result.ts` and the two lines of `throwing.ts` that read it, and a
new error touches `throwing.ts` alone. The trial
held the map from `_tag` to `code` in Features, and the owner has since moved it to Format.
Domain changed only to name the path faults that all targets share.

`Coded` is computed from the core's failure types. A new failure in the core does not
compile until `public-failure.ts` gives it a code.

## What the trials showed

The coordinator repeated the trial on `main` at ff17bb8 on 2026-12-23, with every decision
of the owner in it, the new README and the laws of `equals`. The first four points come
from it, and the rest from the first trial, and still hold.

- The library compiled and passed the lint, layer and recursion gates with 537 lines added
  and 33 removed, comments included.
- Minified, `posix.parse` alone grows from 3,286 to 4,316 bytes, `posix.safeParse` is 4,082,
  and the whole library grows from 9,025 to 11,224. `render` and `equals` keep their size.
- All seven README examples compile and print what the page says.
- Each law of `equals` below failed under its own broken `equals`.

- An exact path type survives every reader, throwing and safe. Asking for `"abs"` and
  assigning to `"rel"` does not compile. The readers are wrapped by a function whose
  return type is written out, which avoids the widening seen in the first trial.
- `posix.safeParse` alone bundles without Windows code, URL code or the throw. The same
  holds for the other two targets.
- The lint, layer, recursion and type checks pass. The lint exception for `throw` is one entry in
  `lint-config.js` for `src/facade/throwing.ts`. It still refuses anything there except
  `throw new Error(message, { cause })`.

## Compared with Zod

| | Zod | Hodos |
| --- | --- | --- |
| Result | "a plain result object containing either the successfully parsed data or a `ZodError`" ([basics](https://zod.dev/basics)) | The same fields. `error` is plain data. |
| `error` is an `Error` | Yes: errors returned by `.safeParse()` are `$ZodRealError` instances ([core](https://zod.dev/packages/core)) | No. `throw result.error` would throw a plain object. |
| Thrown error | `ZodError`, found with `instanceof` | `Error`, with the failure as `cause` |
| Reading `data` before checking `success` | Compiles, and gives `undefined`: the types have `data?: never` ([source](https://github.com/colinhacks/zod/blob/main/packages/zod/src/v4/classic/parse.ts)) | Does not compile |
| Number of problems | A list, `issues` | The first one |
| Spelling of a code | `invalid_type` | `InvalidName` |

## Alternatives rejected

- Read `_tag` in the facade, or map it in Features: The owner chose Format, with one
  lint exception for one named file.
- Rename the tag with one generic function: TypeScript cannot follow it without a
  cast, and it would have to copy fields it does not know.
- One function for every target's failures: A POSIX bundle would then hold the
  Windows codes.
- Put `code` in the core: The owner decided that the core keeps `_tag`, and the
  Effect adapter, which follows 1.0, needs it.
- A named `Eq` value for paths: `equals` already has the shape of Effect's
  `Equivalence`, and fp-ts's `Eq` is `{ equals }`. The adapters after 1.0 offer both.

## Equality has laws, and tests for them

`equals` does not change. Today its tests are examples, and A03 tests its laws for each
target, on every small path:

| Law | Meaning |
| --- | --- |
| Reflexive | A path equals itself, and equals the same path built apart |
| Symmetric | `equals(a, b)` and `equals(b, a)` agree |
| Transitive | If `a` equals `b` and `b` equals `c`, then `a` equals `c` |
| Respects `render` | Two paths are equal exactly when `render` gives them the same text |
| Respects `append` | Equal bases and equal children give equal paths |

Two paths picked at random are almost never equal, and then the laws say nothing. The tests
therefore take every path with at most two names from `a`, `ab` and `b`, as a directory (with
no names too) and as a file (which has at least one name), and make each one twice. Each is taken
as a relative path and below the target's roots. For Windows these are two drives, and shares of
which two differ only in the server's letter case and two only in the share's. `ab` shares a letter with each of the
others, which share none, so an equality that is not transitive shows. A path compared with itself
cannot show a comparison by identity, so the test also compares it with the same path built apart.
The law on `append` starts from every pair that `equals` calls equal, and not only from pairs known
to be, and its children include paths with names.
