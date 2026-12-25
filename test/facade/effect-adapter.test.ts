import assert from "node:assert/strict";
import { test } from "node:test";
import {
  Cause,
  Effect,
  Equal,
  Exit,
  Layer,
  ManagedRuntime,
  Reducer,
  Result,
  Schema,
  pipe,
} from "effect";
import * as fc from "fast-check";
import type {
  Anchor,
  AnyPath,
  Constructors,
  DirectoryEndpoint,
  Endpoint,
  FileEndpoint,
  Path,
  Segment,
  Target,
} from "../../src/facade/index.ts";
import * as hodos from "../../src/facade/index.ts";
import type { InvalidPath } from "../../src/format/invalid-path.ts";
import type { PathFromString } from "../../src/facade/effect/index.ts";
import {
  append,
  equals,
  posix,
  textOf,
  url,
  win32,
} from "../../src/facade/effect/index.ts";
import { rootedPartsOf } from "../domain/fixtures.ts";

/** Whether each type is assignable to the other and neither is `any`. */
type Same<A, B> = 0 extends (1 & A) | (1 & B)
  ? false
  : [A] extends [B]
    ? [B] extends [A]
      ? true
      : false
    : false;

/** Compiles only when the two types are the same. */
const sameType = <A, B>(same: Same<A, B>) => {
  assert.ok(same);
};

const success = <A, E>(result: Result.Result<A, E>): A => {
  assert.ok("success" in result, JSON.stringify(result));
  return result.success;
};

/** The one place where these tests run an Effect. */
const runtime = ManagedRuntime.make(Layer.empty);
const run = <A, E>(effect: Effect.Effect<A, E>) => runtime.runSyncExit(effect);

/** The type of each schema a caller can ask one target for. */
type Asked<T extends Target> = <A extends Anchor, E extends Endpoint<T>>(
  anchor: A,
  endpoint: E,
) => PathFromString<T, A, E>;

/** Names of one target, from every kind of character that it accepts. */
const segments = <T extends Target>({ safeSegment }: Constructors<T>) => {
  const admitted = (text: string) => {
    const result = safeSegment(text);
    return result.success ? [result.data] : [];
  };
  const plain = fc.stringMatching(/^[a-z]{1,4}$/);
  const text = fc.oneof(
    plain,
    fc.string({ unit: "grapheme", maxLength: 4 }),
    fc.constantFrom("%2F", "a b", "\u00e9", "e\u0301", "...", "\u{1F600}"),
  );
  return fc.array(text, { maxLength: 5 }).map(texts => texts.flatMap(admitted));
};

const roundTrips = async <T extends Target>(
  target: T,
  constructors: Constructors<T>,
  asked: Asked<T>,
  ends: { readonly dir: DirectoryEndpoint<T>; readonly file: FileEndpoint<T> },
  roots: ReadonlyArray<Path<T, "abs", DirectoryEndpoint<T>>>,
) => {
  const check = <A extends Anchor, E extends Endpoint<T>>(
    anchor: A,
    endpoint: E,
    path: Path<T, A, E>,
  ) => {
    const schema = asked(anchor, endpoint);
    const text = success(Schema.encodeResult(schema)(path));
    const back = success(Schema.decodeResult(schema)(text));
    assert.ok(hodos.equals(path, back));
    assert.deepEqual(rootedPartsOf(back), rootedPartsOf(path));
    assert.equal(success(Schema.encodeResult(schema)(back)), text);
  };
  const checkAll = (
    root: Path<T, "abs", DirectoryEndpoint<T>>,
    names: Array<Segment<T>>,
  ) => {
    const directory = constructors.directory(names);
    check("rel", ends.dir, directory);
    check("abs", ends.dir, append(root, directory));
    for (const name of names.slice(0, 1)) {
      const file = constructors.file(name);
      check("rel", ends.file, append(directory, file));
      check("abs", ends.file, append(append(root, directory), file));
    }
  };
  await test(
    target + " schemas decode what they encode to an equal path",
    async () => {
      await fc.assert(
        fc.property(
          fc.constantFrom(...roots),
          segments(constructors),
          checkAll,
        ),
        { numRuns: 500 },
      );
    },
  );
};

const native = { dir: "dir", file: "file" } as const;
/** Texts that the targets read differently from each other. */

await roundTrips("posix", hodos.posix, posix.PathFromString, native, [
  posix.root,
]);
await roundTrips("win32", hodos.win32, win32.PathFromString, native, [
  win32.drive("C"),
  success(win32.share("server", "docs")),
]);
await roundTrips(
  "url",
  hodos.url,
  url.PathFromString,
  { dir: "trailingSlash", file: "noTrailingSlash" },
  [url.root],
);

await test("a schema has the exact types of its target, anchor and end", () => {
  const File = posix.PathFromString("abs", "file");
  sameType<typeof File.Type, Path<"posix", "abs", "file">>(true);
  sameType<typeof File.Encoded, string>(true);
  sameType<typeof File.DecodingServices, never>(true);
  const Config = Schema.Struct({ output: File, name: win32.SegmentFromString });
  sameType<
    typeof Config.Type,
    {
      readonly output: Path<"posix", "abs", "file">;
      readonly name: Segment<"win32">;
    }
  >(true);
  const text = '{"output":"/srv/a","name":"b c"}';
  const FromJson = Schema.fromJsonString(Config);
  const config = success(Schema.decodeResult(FromJson)(text));
  assert.equal(posix.render(config.output), "/srv/a");
  assert.equal(textOf(config.name), "b c");
  assert.equal(success(Schema.encodeResult(FromJson)(config)), text);
});

await test("a schema refuses other anchors, ends, spellings and values", () => {
  const schema = posix.PathFromString("abs", "file");
  const decode = Schema.decodeUnknownResult(schema);
  for (const input of ["a", "/a/", "//a", "/a//b", "/a/../b", "/", "", 1]) {
    assert.ok("failure" in decode(input), String(input));
  }
  const decodeUrl = Schema.decodeResult(
    url.PathFromString("abs", "noTrailingSlash"),
  );
  const decodeWindows = Schema.decodeResult(
    win32.PathFromString("abs", "file"),
  );
  assert.ok("failure" in decodeUrl("/%61") && "success" in decodeUrl("/a"));
  assert.ok("failure" in decodeWindows("C:/a"));
  assert.equal(posix.render(success(decode("/ a "))), "/ a ");
  const encode = Schema.encodeUnknownResult(schema);
  const name = success(posix.segment("a"));
  const file = success(decode("/a"));
  assert.equal(success(encode(file)), "/a");
  assert.equal(success(encode({ ...file })), "/a");
  const others = [
    posix.root,
    posix.file(name),
    url.root,
    win32.drive("C"),
    name,
    {},
    null,
    "/a",
  ];
  for (const other of others) assert.ok("failure" in encode(other));
  const windowsFile = win32.file(success(win32.segment("a")));
  assert.ok("failure" in encode(append(win32.drive("C"), windowsFile)));
  const encodeName = Schema.encodeUnknownResult(posix.SegmentFromString);
  assert.equal(success(encodeName(name)), "a");
  assert.equal(success(encodeName({ ...name })), "a");
  const rejectedName = Schema.decodeResult(win32.SegmentFromString)("a/");
  assert.ok("failure" in rejectedName);
  assert.match(rejectedName.failure.message, /"index":1/);
  const foreign = [success(url.segment("a")), posix.root, {}, null, "a"];
  for (const other of foreign) assert.ok("failure" in encodeName(other));
});

await test("a schema failure names the fault and not the refused text", () => {
  const schema = posix.PathFromString("rel", "file");
  const exit = run(
    pipe(
      Schema.decodeEffect(schema)("secret/../b"),
      Effect.catchTag("SchemaError", error => Effect.succeed(error.message)),
    ),
  );
  assert.deepEqual(
    exit,
    Exit.succeed(
      '{"_tag":"InvalidName","position":1,'
        + '"reason":{"_tag":"DotSegment","text":".."}}',
    ),
  );
});

await test("one failure is caught by its tag and the others remain", () => {
  const read = (text: string) =>
    pipe(
      Effect.fromResult(posix.parse("abs", "file", text)),
      Effect.map(posix.render),
      Effect.catchTag("WrongAnchor", ({ expected }) =>
        Effect.succeed("needs " + expected),
      ),
    );
  type Left = Exclude<InvalidPath<"posix">, { readonly _tag: "WrongAnchor" }>;
  sameType<ReturnType<typeof read>, Effect.Effect<string, Left>>(true);
  assert.deepEqual(run(read("a")), Exit.succeed("needs abs"));
  assert.deepEqual(run(read("/a")), Exit.succeed("/a"));
  assert.deepEqual(run(read("//a")), Exit.fail({ _tag: "InvalidRoot" }));
});

await test("a reducer joins relative directories as append does", async () => {
  const { ReducerAppend } = posix;
  const plain = Reducer.make<Path<"posix", "rel", "dir">>(
    ReducerAppend.combine,
    posix.empty,
  );
  const directories = fc.array(segments(hodos.posix).map(posix.directory));
  const agrees = (paths: Array<Path<"posix", "rel", "dir">>) => {
    const joined = ReducerAppend.combineAll(paths);
    assert.ok(equals(joined, plain.combineAll(paths)));
    assert.ok(equals(joined, ReducerAppend.combineAll(paths.values())));
  };
  await fc.assert(fc.property(directories, agrees));
  assert.ok(equals(ReducerAppend.combineAll([]), posix.empty));
  const parts = [["a"], ["b", "c"]].map(names =>
    success(posix.directoryFrom(names)),
  );
  assert.equal(
    posix.render(append(posix.root, ReducerAppend.combineAll(parts))),
    "/a/b/c/",
  );
});

await test("equals is an Equivalence, and Equal agrees with it", () => {
  const read = (text: string): AnyPath<"posix"> =>
    success(posix.parse("abs", "file", text));
  const schema = posix.PathFromString("abs", "file");
  const same = Schema.toEquivalence(Schema.Struct({ file: schema }));
  for (const [left, right] of [
    ["/a", "/a"],
    ["/a", "/b"],
    ["/a", "/a/b"],
  ]) {
    assert.ok(left !== undefined && right !== undefined);
    const expected = left === right;
    assert.equal(equals(read(left), read(right)), expected);
    assert.equal(Equal.equals(read(left), read(right)), expected);
    const decode = Schema.decodeResult(schema);
    assert.equal(
      same({ file: success(decode(left)) }, { file: success(decode(right)) }),
      expected,
    );
  }
});

await test("a failure that nobody caught still prints its tag", () => {
  const cause = Cause.fail({ _tag: "InvalidRoot" });
  assert.match(Cause.pretty(cause), /InvalidRoot/);
});
