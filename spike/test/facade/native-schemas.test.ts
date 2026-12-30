import assert from "node:assert/strict";
import { test } from "node:test";
import { Effect, Layer, ManagedRuntime, Result, Schema, pipe } from "effect";
import * as fc from "fast-check";
import * as hodos from "../../src/facade/index.ts";
import {
  append,
  equals,
  native,
  Paths,
  posixPaths,
  win32Paths,
} from "../../src/facade/effect/index.ts";
import { nameOf } from "./name-arbitrary.ts";

const success = <A, E>(result: Result.Result<A, E>): A => {
  assert.ok("success" in result, JSON.stringify(result));
  return result.success;
};
const errorMessage = (error: Schema.SchemaError): string => error.message;
const messageOf = <A, R>(
  work: Effect.Effect<A, Schema.SchemaError, R>,
): Effect.Effect<string, A, R> =>
  pipe(work, Effect.flip, Effect.map(errorMessage));

const onPosix = ManagedRuntime.make(Paths.layerPosix);
const onWindows = ManagedRuntime.make(Paths.layerWin32);
const Folder = native.PathFromString("abs", "dir");
const File = native.PathFromString("rel", "file");
const decodeFolder = Schema.decodeUnknownEffect(Folder);
const decodeFile = Schema.decodeUnknownEffect(File);
const encodeFolder = Schema.encodeEffect(Folder);
const encodeFile = Schema.encodeEffect(File);

const systems = [
  {
    name: "POSIX",
    runtime: onPosix,
    main: hodos.posixPaths,
    roots: ["/"],
    foreign: "C:\\data\\",
    foreignFailure: '{"_tag":"WrongAnchor","expected":"abs"}',
    lenient: ["/srv/data", "/srv//data/"],
    reservedNameAfterFolder: "data/NUL",
  },
  {
    name: "Windows",
    runtime: onWindows,
    main: hodos.win32Paths,
    roots: ["C:\\", "\\\\server\\docs\\"],
    foreign: "/srv/data/",
    foreignFailure: '{"_tag":"InvalidRoot"}',
    lenient: ["C:\\data", "c:\\data\\", "C:/data/", "C:\\a\\\\b\\"],
    reservedNameAfterFolder: "data\\NUL",
  },
];

const nameText = nameOf(hodos.win32);
const names = fc.tuple(nameText, fc.array(nameText, { maxLength: 4 }));

for (const system of systems) {
  const { name, runtime, main, roots, foreign, foreignFailure, lenient } =
    system;
  await test(`native schemas match the main entry on ${name}`, async () => {
    const written = (path: hodos.AnyPath<"native">) => {
      const text = main.safeRender(path);
      assert.ok(text.success);
      return text.data;
    };
    const check = (
      root: string,
      first: string,
      rest: ReadonlyArray<string>,
    ) => {
      const texts = [first, ...rest];
      const directory = main.directoryFrom(texts);
      const folder = append(main.parse("abs", "dir", root), directory);
      const last = main.file(main.segment(first));
      const file = append(directory, last);
      const folderText = runtime.runSync(encodeFolder(folder));
      const fileText = runtime.runSync(encodeFile(file));
      assert.equal(folderText, written(folder));
      assert.equal(fileText, written(file));
      assert.ok(equals(runtime.runSync(decodeFolder(folderText)), folder));
      assert.ok(equals(runtime.runSync(decodeFile(fileText)), file));
    };
    const checkRoots = ([first, rest]: [string, ReadonlyArray<string>]) => {
      for (const root of roots) check(root, first, rest);
    };
    await fc.assert(fc.property(names, checkRoots));
  });

  await test(`native schemas read strictly on ${name}`, () => {
    for (const text of lenient) {
      assert.ok(main.safeParseLenient("abs", "dir", text).success, text);
      const message = runtime.runSync(messageOf(decodeFolder(text)));
      assert.match(message, /"_tag":"/, text);
    }
  });

  await test(`decoding refuses a foreign root on ${name}`, () => {
    assert.equal(
      runtime.runSync(messageOf(decodeFolder(foreign))),
      foreignFailure,
    );
  });

  await test(`native names follow the Windows rules on ${name}`, () => {
    for (const refused of ["NUL", "a?b", "a."]) {
      const message = runtime.runSync(messageOf(decodeFile(refused)));
      assert.match(message, /"_tag":"InvalidName"/, refused);
    }
  });

  await test(`native paths report a nested reserved name on ${name}`, () => {
    const message = runtime.runSync(
      messageOf(decodeFile(system.reservedNameAfterFolder)),
    );
    assert.equal(
      message,
      '{"_tag":"InvalidName","position":1,'
        + '"reason":{"_tag":"ReservedName"}}',
    );
  });
}

await test("native schemas use the service that the program supplies", () => {
  const read = success(posixPaths.parse("abs", "dir", "/from/parse/"));
  const custom = Layer.succeed(Paths, {
    ...posixPaths,
    parse: (anchor, endpoint, text) => {
      assert.equal(text, "any text");
      return posixPaths.parse(anchor, endpoint, "/from/parse/");
    },
    render: path => {
      assert.ok(equals(path, read));
      return Result.succeed("from render");
    },
  });
  const runtime = ManagedRuntime.make(custom);
  assert.ok(equals(runtime.runSync(decodeFolder("any text")), read));
  assert.equal(runtime.runSync(encodeFolder(read)), "from render");
});

await test("encoding refuses a root of the other system", () => {
  const windows = success(win32Paths.parse("abs", "dir", "C:\\data\\"));
  const slash = success(posixPaths.parse("abs", "dir", "/srv/"));
  const expected = '{"_tag":"InvalidRoot"}';
  assert.equal(onPosix.runSync(messageOf(encodeFolder(windows))), expected);
  assert.equal(onWindows.runSync(messageOf(encodeFolder(slash))), expected);
});

await test("a native failure has every field and not the refused text", () => {
  const message = onPosix.runSync(messageOf(decodeFile("secret/../b")));
  assert.equal(
    message,
    '{"_tag":"InvalidName","position":1,'
      + '"reason":{"_tag":"DotSegment","text":".."}}',
  );
});

await test("a native name needs no service and keeps its exact text", () => {
  const decode = Schema.decodeResult(native.SegmentFromString);
  const encode = Schema.encodeResult(native.SegmentFromString);
  for (const text of ["A b", "\u00e9", "e\u0301", ".x"]) {
    const name = success(decode(text));
    assert.equal(hodos.textOf(name), text);
    assert.equal(success(encode(name)), text);
  }
  for (const refused of ["NUL", "com1.txt", "a:b", "a ", ".."]) {
    assert.ok("failure" in decode(refused), refused);
  }
});
