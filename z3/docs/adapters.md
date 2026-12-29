# Adapters for Effect, neverthrow, and fp-ts

In an adapter, a function that can refuse, such as `segment`, returns the result
type of the library. That is a `Result` for Effect and neverthrow, and an
`Either` for fp-ts. Each program on this page has a function `profilePath`, like
[the one in the
README](../README.md#you-can-write-a-function-once-for-linux-and-windows), which
gives the file for a user's profile. [Examples](examples.md) has more tasks with
Effect and neverthrow, and [a program for
fp-ts](examples.md#supply-the-path-functions-with-an-fp-ts-reader).

To run a program from this page, install Hodos and the library, and save the
program as `try.mts`, as the
[README](../README.md#run-the-examples) describes.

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
