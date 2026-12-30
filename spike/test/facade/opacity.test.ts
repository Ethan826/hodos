import assert from "node:assert/strict";
import { test } from "node:test";
import * as facade from "../../src/facade/index.ts";
import type {
  Constructors,
  DirectoryEndpoint,
  Path,
  Target,
} from "../../src/facade/index.ts";
import {
  append,
  posix,
  url,
  win32,
  segmentsOf,
  textOf,
} from "../../src/facade/index.ts";
import { rootedPartsOf as partsOf, windowsRoots } from "../domain/fixtures.ts";
import { startOf } from "../../src/domain/path.ts";
import { startRoot } from "../../src/domain/start.ts";

/** Inspects a genuine opaque value's hidden record for the freeze promise. */
const assertFrozen = (value: object) => {
  assert.equal(Object.isFrozen(value), true);
  const keys = Object.getOwnPropertySymbols(value);
  assert.equal(keys.length, 1);
  const key = keys[0];
  assert.ok(key !== undefined);
  const record: unknown = Reflect.get(value, key);
  assert.ok(typeof record === "object" && record !== null);
  assert.equal(Object.isFrozen(record), true);
};

const suite = async <T extends Target>(
  label: string,
  constructors: Constructors<T>,
  roots: ReadonlyArray<Path<T, "abs", DirectoryEndpoint<T>>>,
) => {
  await test(label + " freezes every constructor and appended path", () => {
    const segment = constructors.segment("a");
    const directory = constructors.directory([segment]);
    const file = constructors.file(segment);
    const replacement = () => segment;
    assert.equal(Reflect.set(constructors, "segment", replacement), false);
    assert.equal(Reflect.set(constructors, "added", replacement), false);
    assertFrozen(segment);
    const paths = [
      constructors.empty,
      ...roots,
      directory,
      file,
      append(directory, file),
      ...roots.map(root => append(root, directory)),
    ];
    for (const path of paths) {
      assertFrozen(path);
      assert.equal(Object.isFrozen(segmentsOf(path)), true);
      assertFrozen(startOf(path));
      assert.equal(Object.isFrozen(startRoot(startOf(path))), true);
    }
  });

  await test(label + " copies still read their hidden records", () => {
    const segment = constructors.segment("a");
    const path = constructors.directory([segment]);
    assert.deepEqual(Object.getOwnPropertyNames(segment), []);
    assert.deepEqual(Object.getOwnPropertyNames(path), []);
    const falseSegment = { target: "other", text: "different" };
    const falsePath = {
      target: "other",
      anchor: "abs",
      endpoint: "other",
      segments: [],
    };
    const spreadSegment = { ...segment, ...falseSegment };
    const assignedSegment = Object.assign({}, segment, falseSegment);
    assert.equal(textOf(spreadSegment), "a");
    assert.equal(textOf(assignedSegment), "a");
    const spreadPath = { ...path, ...falsePath };
    const assignedPath = Object.assign({}, path, falsePath);
    assert.deepEqual(partsOf(spreadPath), partsOf(path));
    assert.deepEqual(partsOf(assignedPath), partsOf(path));
  });
};

await suite("POSIX", posix, [posix.root]);
await suite("URL", url, [url.root]);
await suite("Windows", win32, windowsRoots);

/** Compares the complete list of own property names, ignoring order. */
const hasExactly = (
  value: object,
  expected: ReadonlyArray<string>,
): boolean => {
  const actual = Object.getOwnPropertyNames(value).sort();
  const matches = (name: string, index: number) => name === actual[index];
  return (
    expected.length === actual.length && [...expected].sort().every(matches)
  );
};

await test("the public runtime surface is exact", () => {
  assert.ok(
    hasExactly(facade, [
      "anchorOf",
      "append",
      "endpointOf",
      "equals",
      "posix",
      "posixPaths",
      "segmentsOf",
      "targetOf",
      "textOf",
      "url",
      "win32",
      "win32Paths",
    ]),
  );
  const shared = [
    "directory",
    "directoryFrom",
    "empty",
    "extension",
    "file",
    "root",
    "segment",
    "safeDirectoryFrom",
    "safeExtension",
    "safeSegment",
    "uploadSegment",
    "safeUploadSegment",
    "withExtension",
  ];
  const texts = [
    "parse",
    "parseLenient",
    "render",
    "safeParse",
    "safeParseLenient",
  ];
  assert.ok(hasExactly(posix, [...shared, ...texts, "fromWin32"]), "posix");
  assert.ok(hasExactly(url, [...shared, ...texts]), "url");
  assert.ok(
    hasExactly(win32, [
      ...shared.filter(member => member !== "root"),
      ...texts,
      "drive",
      "share",
      "safeShare",
      "rootOf",
    ]),
    "win32",
  );
  for (const constructors of [posix, url, win32]) {
    assert.deepEqual(Object.getOwnPropertySymbols(constructors), [
      Symbol.toStringTag,
    ]);
  }
});
