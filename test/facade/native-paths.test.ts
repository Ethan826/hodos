import assert from "node:assert/strict";
import { test } from "node:test";
import { pipe } from "effect";
import * as fc from "fast-check";
import type {
  InvalidText,
  NativePaths,
  SafeResult,
} from "../../src/facade/index.ts";
import * as hodos from "../../src/facade/index.ts";

const {
  anchorOf,
  append,
  endpointOf,
  equals,
  posix,
  segmentsOf,
  textOf,
  win32,
} = hodos;
const { posixPaths, win32Paths } = hodos;

const data = <Value, Error>(result: SafeResult<Value, Error>): Value => {
  assert.ok(result.success, JSON.stringify(result));
  return result.data;
};

const comparableNames = fc.array(
  fc.string().filter(text => win32.safeSegment(text).success),
);

await test("native slash paths match POSIX for Windows names", async () => {
  const check = (names: ReadonlyArray<string>) => {
    const concrete = append(posix.root, posix.directoryFrom(names));
    const path = append(
      posixPaths.parse("abs", "dir", "/"),
      win32Paths.directoryFrom(names),
    );
    const written = data(posixPaths.safeRender(path));
    assert.equal(written, posix.render(concrete));
    assert.ok(equals(posixPaths.parse("abs", "dir", written), path));
  };
  await fc.assert(fc.property(comparableNames, check));
});

await test("native drive and share paths agree with Windows", async () => {
  const check = (names: ReadonlyArray<string>) => {
    for (const prefix of ["C:\\", "\\\\server\\docs\\"]) {
      const concrete = append(
        win32.parse("abs", "dir", prefix),
        win32.directoryFrom(names),
      );
      const path = append(
        win32Paths.parse("abs", "dir", prefix),
        posixPaths.directoryFrom(names),
      );
      const written = data(win32Paths.safeRender(path));
      assert.equal(written, win32.render(concrete));
      assert.ok(equals(win32Paths.parse("abs", "dir", written), path));
    }
  };
  await fc.assert(fc.property(comparableNames, check));
});

await test("only the root's own writer writes a mixed absolute path", () => {
  const posixPart = posixPaths.directoryFrom(["UP"]);
  const windowsPart = win32Paths.file(win32Paths.segment("End"));
  const slash = append(
    posixPaths.parse("abs", "dir", "/"),
    append(posixPart, windowsPart),
  );
  assert.equal(data(posixPaths.safeRender(slash)), "/UP/End");
  assert.deepEqual(win32Paths.safeRender(slash), {
    success: false,
    error: { code: "InvalidRoot" },
  });
  for (const prefix of ["C:\\", "\\\\server\\docs\\"]) {
    const path = append(
      win32Paths.parse("abs", "dir", prefix),
      append(posixPart, windowsPart),
    );
    assert.equal(data(win32Paths.safeRender(path)), prefix + "UP\\End");
    assert.deepEqual(posixPaths.safeRender(path), {
      success: false,
      error: { code: "InvalidRoot" },
    });
  }
});

await test("both writers round-trip mixed relative directories", async () => {
  const check = (left: ReadonlyArray<string>, right: ReadonlyArray<string>) => {
    const path = append(
      posixPaths.directoryFrom(left),
      win32Paths.directoryFrom(right),
    );
    const names = left.concat(right);
    const slash = data(posixPaths.safeRender(path));
    const backslash = data(win32Paths.safeRender(path));
    assert.equal(slash, posix.render(posix.directoryFrom(names)));
    assert.equal(backslash, win32.render(win32.directoryFrom(names)));
    assert.ok(equals(posixPaths.parse("rel", "dir", slash), path));
    assert.ok(equals(win32Paths.parse("rel", "dir", backslash), path));
  };
  check([], []);
  await fc.assert(fc.property(comparableNames, comparableNames, check));
});

await test("relative paths take the writer's separator", () => {
  const slash = posixPaths.parse("rel", "file", "One/Two/End");
  const backslash = win32Paths.parse("rel", "file", "One\\Two\\End");
  assert.equal(data(win32Paths.safeRender(slash)), "One\\Two\\End");
  assert.equal(data(posixPaths.safeRender(backslash)), "One/Two/End");
});

await test("native readers and constructors match Windows name faults", () => {
  assert.equal(posix.render(posix.parse("abs", "file", "/NUL")), "/NUL");
  for (const text of ["NUL", "..", "a:b.", "bad|.", "end.", "\ud800"]) {
    const windows = win32.safeSegment(text);
    assert.ok(!windows.success);
    for (const paths of [posixPaths, win32Paths]) {
      assert.deepEqual(paths.safeSegment(text), windows);
      const nameFailure: InvalidText<"native"> = {
        code: "InvalidName",
        position: 1,
        reason: windows.error,
      };
      assert.deepEqual(paths.safeDirectoryFrom(["ok", text]), {
        success: false,
        error: nameFailure,
      });
      const prefix = paths === posixPaths ? "/ok/" : "C:\\ok\\";
      assert.deepEqual(paths.safeParse("abs", "file", prefix + text), {
        success: false,
        error: nameFailure,
      });
      assert.deepEqual(paths.safeParseLenient("abs", "file", prefix + text), {
        success: false,
        error: nameFailure,
      });
    }
  }
});

await test("each reader accepts its roots and refuses the other roots", () => {
  for (const read of [posixPaths.safeParse, posixPaths.safeParseLenient]) {
    assert.ok(read("abs", "dir", "/").success);
    assert.ok(!read("abs", "dir", "C:\\").success);
    assert.ok(!read("abs", "dir", "\\\\server\\docs\\").success);
  }
  for (const read of [win32Paths.safeParse, win32Paths.safeParseLenient]) {
    assert.ok(!read("abs", "dir", "/").success);
    assert.ok(read("abs", "dir", "C:\\").success);
    assert.ok(read("abs", "dir", "\\\\server\\docs\\").success);
  }
});

const readLenient = (
  paths: NativePaths,
  anchor: "rel" | "abs",
  input: string,
  expected: string,
) => {
  assert.ok(!paths.safeParse(anchor, "dir", input).success);
  const path = paths.parseLenient(anchor, "dir", input);
  assert.equal(data(paths.safeRender(path)), expected);
};

await test("the POSIX lenient reader uses POSIX respelling", () => {
  readLenient(posixPaths, "rel", "a//b/", "a/b/");
  readLenient(posixPaths, "rel", "./a/", "a/");
  readLenient(posixPaths, "rel", "a", "a/");
  assert.ok(!posixPaths.safeParseLenient("rel", "dir", "a\\b/").success);
  assert.ok(!posixPaths.safeParseLenient("rel", "dir", "../").success);
});

await test("the Windows lenient reader uses Windows respelling", () => {
  readLenient(win32Paths, "rel", "a\\\\b\\", "a\\b\\");
  readLenient(win32Paths, "rel", ".\\a\\", "a\\");
  readLenient(win32Paths, "rel", "a", "a\\");
  readLenient(win32Paths, "rel", "a/b\\", "a\\b\\");
  readLenient(win32Paths, "abs", "c:\\a\\", "C:\\a\\");
  assert.ok(!win32Paths.safeParseLenient("abs", "dir", "C:").success);
  assert.ok(!win32Paths.safeParseLenient("rel", "dir", "..\\").success);
});

await test("both services inspect all four frozen roots", () => {
  const cases = [
    { path: posixPaths.empty, root: { kind: "relative" } },
    { path: posixPaths.parse("abs", "dir", "/"), root: { kind: "slash" } },
    {
      path: win32Paths.parse("abs", "dir", "Z:\\"),
      root: { kind: "drive", letter: "Z" },
    },
    {
      path: win32Paths.parse("abs", "dir", "\\\\Server\\Docs\\"),
      root: { kind: "share", server: "Server", share: "Docs" },
    },
  ];
  for (const { path, root } of cases) {
    for (const paths of [posixPaths, win32Paths]) {
      const actual = paths.rootOf(path);
      assert.deepEqual(actual, root);
      assert.ok(Object.isFrozen(actual));
    }
  }
});

const reportPath = (paths: NativePaths) => {
  const folder = paths.directoryFrom(["reports", "today"]);
  const report = pipe(
    "summary",
    paths.segment,
    paths.withExtension(paths.extension("JSON")),
    paths.file,
  );
  return paths.safeRender(append(folder, report));
};

await test("one service-only program renders on both systems", () => {
  assert.equal(data(reportPath(posixPaths)), "reports/today/summary.JSON");
  assert.equal(data(reportPath(win32Paths)), "reports\\today\\summary.JSON");
});

await test("reading a mixed absolute file preserves its parts", () => {
  const path = append(
    win32Paths.parse("abs", "dir", "\\\\Server\\Docs\\"),
    posixPaths.file(posixPaths.segment("End")),
  );
  const read = win32Paths.parse(
    "abs",
    "file",
    data(win32Paths.safeRender(path)),
  );
  assert.equal(anchorOf(read), "abs");
  assert.equal(endpointOf(read), "file");
  assert.deepEqual(win32Paths.rootOf(read), {
    kind: "share",
    server: "Server",
    share: "Docs",
  });
  assert.deepEqual(segmentsOf(read).map(textOf), ["End"]);
});
