import assert from "node:assert/strict";
import { test } from "node:test";
import type { AnyPath, DriveLetter } from "../../src/facade/index.ts";
import { append, equals, win32 } from "../../src/facade/index.ts";

const letters: ReadonlyArray<DriveLetter> = [
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
  "K",
  "L",
  "M",
  "N",
  "O",
  "P",
  "Q",
  "R",
  "S",
  "T",
  "U",
  "V",
  "W",
  "X",
  "Y",
  "Z",
];

const directory = win32.directory([win32.segment("docs")]);
const file = win32.file(win32.segment("report"));

const assertRoot = (path: AnyPath<"win32">, expected: object) => {
  const root = win32.rootOf(path);
  assert.deepEqual(root, expected);
  assert.ok(Object.isFrozen(root));
};

const share = (server: string, folder: string) => {
  const result = win32.safeShare(server, folder);
  assert.ok(result.success);
  return result.data;
};

const assertRead = (
  anchor: "abs" | "rel",
  end: "dir" | "file",
  canonical: string,
  lenient: string,
  expected: object,
) => {
  const strict = win32.safeParse(anchor, end, canonical);
  const tolerant = win32.safeParseLenient(anchor, end, lenient);
  assert.ok(strict.success, canonical);
  assert.ok(tolerant.success, lenient);
  assertRoot(strict.data, expected);
  assertRoot(tolerant.data, expected);
  assert.equal(win32.render(strict.data), canonical);
  assert.equal(win32.render(tolerant.data), canonical);
};

for (const letter of letters) {
  await test("Windows root preserves drive " + letter, () => {
    const root = win32.drive(letter);
    const expected = { kind: "drive", letter };
    assertRoot(root, expected);
    assertRoot(append(root, directory), expected);
    assertRoot(append(root, file), expected);
    assertRoot(append(append(root, directory), file), expected);
    assertRoot(append(append(root, directory), directory), expected);
    assert.equal(win32.render(root), letter + ":\\");
    const lenient = letter.toLowerCase() + ":/";
    assertRead("abs", "dir", letter + ":\\", lenient, expected);
    assertRead("abs", "dir", letter + ":\\docs\\", lenient + "docs", expected);
    assertRead(
      "abs",
      "file",
      letter + ":\\docs\\a",
      lenient + "docs/a",
      expected,
    );
  });
}

await test("Windows root preserves the case of share names", () => {
  const root = share("Server", "Docs");
  const expected = { kind: "share", server: "Server", share: "Docs" };
  assertRoot(root, expected);
  assertRoot(append(root, directory), expected);
  assertRoot(append(root, file), expected);
  assertRoot(append(append(root, directory), file), expected);
  assertRoot(append(append(root, directory), directory), expected);
  assert.equal(win32.render(root), "\\\\Server\\Docs\\");
  assert.equal(equals(root, share("server", "Docs")), false);
  assert.equal(equals(root, share("Server", "docs")), false);
  assert.equal(equals(root, share("Server", "Docs")), true);
  assertRoot(share("sErVeR", "dOcS"), {
    kind: "share",
    server: "sErVeR",
    share: "dOcS",
  });
});

await test("Windows relative paths have no root", () => {
  const expected = { kind: "relative" };
  for (const path of [
    win32.empty,
    directory,
    file,
    append(directory, file),
    append(directory, directory),
    append(append(directory, directory), file),
    append(append(directory, directory), directory),
  ]) {
    assertRoot(path, expected);
  }
});

await test("Windows readers preserve the admitted drive and share root", () => {
  const drive = { kind: "drive", letter: "C" };
  const shared = { kind: "share", server: "Server", share: "Docs" };
  const relative = { kind: "relative" };
  const rows = [
    ["abs", "dir", "C:\\", "c:/", drive],
    ["abs", "dir", "C:\\docs\\", "c:/docs", drive],
    ["abs", "file", "C:\\docs\\a", "c:/docs/a", drive],
    ["abs", "dir", "\\\\Server\\Docs\\", "//Server/Docs", shared],
    ["abs", "dir", "\\\\Server\\Docs\\a\\", "//Server/Docs/a", shared],
    ["abs", "file", "\\\\Server\\Docs\\a", "//Server/Docs/a", shared],
    ["rel", "dir", ".\\", "./", relative],
    ["rel", "dir", "docs\\", "docs", relative],
    ["rel", "file", "docs\\a", "docs/a", relative],
  ] satisfies ReadonlyArray<
    readonly ["abs" | "rel", "dir" | "file", string, string, object]
  >;
  for (const [anchor, end, canonical, lenient, expected] of rows) {
    assertRead(anchor, end, canonical, lenient, expected);
  }
});
