import assert from "node:assert/strict";
import { test } from "node:test";
import { append } from "../../src/features/append.ts";
import { fromWin32 } from "../../src/features/from-win32.ts";
import {
  name,
  names,
  rootedPartsOf as partsOf,
  win32,
} from "../domain/fixtures.ts";

const words = [
  [],
  ["a"],
  [" x"],
  ["é", "e\u0301"],
  ["%2F", "~", "a"],
  ["a", "b.c", "a"],
];
const directory = (texts: ReadonlyArray<string>) =>
  win32.directory(names(win32, texts));
const fileIn = (texts: ReadonlyArray<string>) =>
  append(directory(texts), win32.file(name(win32, "f.ts")));

await test("fromWin32 keeps the names and the end of a relative path", () => {
  for (const texts of words) {
    const root = { kind: "relative" };
    const common = { target: "posix", root, anchor: "rel" };
    assert.deepEqual(partsOf(fromWin32(directory(texts))), {
      ...common,
      endpoint: "dir",
      texts,
    });
    assert.deepEqual(partsOf(fromWin32(fileIn(texts))), {
      ...common,
      endpoint: "file",
      texts: [...texts, "f.ts"],
    });
  }
});

await test("converting a joined path joins the converted paths", () => {
  for (const first of words) {
    for (const second of words) {
      for (const child of [directory(second), fileIn(second)]) {
        const base = directory(first);
        assert.deepEqual(
          partsOf(fromWin32(append(base, child))),
          partsOf(append(fromWin32(base), fromWin32(child))),
        );
      }
    }
  }
});
