import assert from "node:assert/strict";
import { test } from "node:test";
import { Effect, Layer, ManagedRuntime, pipe } from "effect";
import * as either from "fp-ts/lib/Either.js";
import * as reader from "fp-ts/lib/ReaderEither.js";
import { Paths } from "../../src/facade/effect/index.ts";
import {
  native,
  PosixPathsProvider,
  Win32PathsProvider,
} from "../../src/facade/fp-ts/index.ts";
import { posixPaths, win32Paths } from "../../src/facade/index.ts";

const read = (text: string) =>
  Effect.gen(function* () {
    const paths = yield* Paths;
    const value = yield* Effect.fromResult(paths.parse("abs", "file", text));
    return yield* Effect.fromResult(paths.render(value));
  });

const runtime = ManagedRuntime.make(Layer.empty);

await test("the POSIX Effect layer reads an absolute slash path", () => {
  const text = "/data/a";
  assert.equal(
    runtime.runSync(Effect.provide(read(text), Paths.layerPosix)),
    text,
  );
});

await test("the Windows Effect layer reads a fully qualified drive", () => {
  const text = "C:\\data\\a";
  assert.equal(
    runtime.runSync(Effect.provide(read(text), Paths.layerWin32)),
    text,
  );
});

interface RequestedText {
  readonly "hodos/PathsService": string;
}

const requestedText: reader.ReaderEither<
  RequestedText,
  never,
  string
> = services => either.right(services["hodos/PathsService"]);

const readText = native.parse("abs", "file");
const program = pipe(requestedText, reader.flatMap(readText));

await test("fp-ts providers spread beside a service of the same name", () => {
  assert.equal(Object.keys(PosixPathsProvider).length, 0);
  assert.equal(Object.keys(Win32PathsProvider).length, 0);
  const posix = { ...PosixPathsProvider, "hodos/PathsService": "/data/a" };
  const win32 = { ...Win32PathsProvider, "hodos/PathsService": "C:\\data\\a" };
  assert.deepEqual(
    program(posix),
    either.right(posixPaths.parse("abs", "file", "/data/a")),
  );
  assert.deepEqual(
    program(win32),
    either.right(win32Paths.parse("abs", "file", "C:\\data\\a")),
  );
});
