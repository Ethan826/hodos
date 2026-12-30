import assert from "node:assert/strict";
import { test } from "node:test";
import type { AnyPath } from "../../src/domain/path.ts";
import { compose, equals } from "../../src/domain/path.ts";
import { rootOf } from "../../src/domain/win32.ts";
import type { DriveLetter } from "../../src/domain/drive-letter.ts";
import { name, names, share, win32 } from "./fixtures.ts";

const roots = [
  { value: win32.drive("C"), expected: { kind: "drive", letter: "C" } },
  { value: win32.drive("Z"), expected: { kind: "drive", letter: "Z" } },
  {
    value: share("server", "docs"),
    expected: { kind: "share", server: "server", share: "docs" },
  },
  {
    value: share("Server", "docs"),
    expected: { kind: "share", server: "Server", share: "docs" },
  },
  {
    value: share("server", "Docs"),
    expected: { kind: "share", server: "server", share: "Docs" },
  },
  {
    value: share("server", "data"),
    expected: { kind: "share", server: "server", share: "data" },
  },
  {
    value: share("backup", "docs"),
    expected: { kind: "share", server: "backup", share: "docs" },
  },
];

const directory = (texts: ReadonlyArray<string>) =>
  win32.directory(names(win32, texts));
const file = (text: string) => win32.file(name(win32, text));

await test("roots are distinct and survive composition", () => {
  const paths: Array<AnyPath<"win32">> = [
    win32.empty,
    directory(["a"]),
    file("a"),
    file("A"),
  ];
  for (const { value, expected } of roots) {
    assert.deepEqual(rootOf(value), expected);
    const base = compose(value, directory(["a", "a"]));
    const child = compose(directory(["b"]), file("c"));
    const joined = compose(base, child);
    assert.deepEqual(rootOf(joined), expected);
    paths.push(value, base, joined);
  }
  for (const [index, first] of paths.entries()) {
    for (const [other, second] of paths.entries()) {
      assert.equal(equals(first, second), index === other);
    }
  }
});

await test("composition keeps the root of the base", () => {
  const rootPath = (item: (typeof roots)[number]) => item.value;
  const bases = [win32.empty, directory(["a"]), ...roots.map(rootPath)];
  const children = [win32.empty, directory(["x", "y"]), file("z")];
  for (const base of bases) {
    for (const child of children) {
      assert.deepEqual(rootOf(compose(base, child)), rootOf(base));
    }
  }
});

const drive = win32.drive("C");
const shared = share("server", "docs");

await test("paths on different roots are different", () => {
  const onDrive = compose(drive, file("a"));
  assert.equal(equals(onDrive, compose(win32.drive("C"), file("a"))), true);
  assert.equal(equals(onDrive, compose(win32.drive("D"), file("a"))), false);
  assert.equal(equals(onDrive, compose(shared, file("a"))), false);
});

/** Every drive letter, including the boundaries of its closed vocabulary. */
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

await test("every drive letter constructs without throwing", () => {
  for (const letter of letters) {
    const check = () => {
      const drive = win32.drive(letter);
      assert.deepEqual(rootOf(drive), { kind: "drive", letter });
    };
    assert.doesNotThrow(check);
  }
});
