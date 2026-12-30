import assert from "node:assert/strict";
import { posix, win32 } from "node:path";
import { test } from "node:test";
import { pathFromRoot, slashPath } from "./system-path.ts";

await test("Windows separators become slashes", () => {
  assert.equal(
    slashPath("D:\\repo\\src\\domain\\name.ts", win32.sep),
    "D:/repo/src/domain/name.ts",
  );
});

await test("POSIX paths preserve a backslash within a name", () => {
  const path = "/repo/src/a\\b/name.ts";
  assert.equal(slashPath(path, posix.sep), path);
  assert.equal(pathFromRoot("/repo", path, posix), "src/a\\b/name.ts");
});

await test("writing an already converted path changes nothing", () => {
  const path = slashPath("src\\domain\\name.ts", win32.sep);
  assert.equal(slashPath(path, win32.sep), path);
});

await test("a Windows file is named from its root with slashes", () => {
  assert.equal(
    pathFromRoot("D:\\repo", "D:\\repo\\src\\domain\\name.ts", win32),
    "src/domain/name.ts",
  );
});

await test("a file on another drive is outside the root", () => {
  assert.throws(
    () => pathFromRoot("D:\\repo", "C:\\temp\\file.ts", win32),
    /outside root/u,
  );
});

await test("siblings and parents are outside the root on both systems", () => {
  assert.throws(
    () => pathFromRoot("/repo", "/repo-other/file.ts", posix),
    /outside root/u,
  );
  assert.throws(
    () => pathFromRoot("D:\\repo", "D:\\repo-other\\file.ts", win32),
    /outside root/u,
  );
  assert.throws(
    () => pathFromRoot("/repo/nested", "/repo", posix),
    /outside root/u,
  );
  assert.throws(
    () => pathFromRoot("D:\\repo\\nested", "D:\\repo", win32),
    /outside root/u,
  );
});

await test("a name starting with two dots can be inside the root", () => {
  assert.doesNotThrow(() => {
    assert.equal(
      pathFromRoot("/repo", "/repo/..name/file.ts", posix),
      "..name/file.ts",
    );
  });
  assert.doesNotThrow(() => {
    assert.equal(
      pathFromRoot("D:\\repo", "D:\\repo\\..name\\file.ts", win32),
      "..name/file.ts",
    );
  });
});
