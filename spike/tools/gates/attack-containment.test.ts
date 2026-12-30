import assert from "node:assert/strict";
import { posix as nodePosix, win32 as nodeWin32 } from "node:path";
import { test } from "node:test";
import { append, posixPaths, win32Paths } from "../../src/facade/index.ts";
import { posixNativeAttacks } from "../../test/facade/attack-native-paths.ts";
import type { Outcome, Reading } from "../../test/facade/attack-readers.ts";
import {
  readPosixNativePath,
  readPosixPath,
  readWin32Path,
  readWindowsNativePath,
} from "../../test/facade/attack-readers.ts";
import type { Group, PathAttack } from "../../test/facade/attack-types.ts";
import { attacks } from "../../test/facade/attacks.ts";

const rowsOf = <Attack>(group: Group<Attack>) => group.attacks;

const inPosixBase = (text: string) => nodePosix.resolve("/base", text);
const inWindowsBase = (text: string) => nodeWin32.resolve("C:\\base", text);

/** The relative texts of a table, whose paths must stay in a folder. */
const entriesOf = <T extends "posix" | "win32" | "native">(
  groups: ReadonlyArray<Group<PathAttack<T>>>,
) => {
  const isEntry = ({ anchor }: PathAttack<T>) => anchor === "rel";
  return groups.flatMap(rowsOf).filter(isEntry);
};

const writtenIn = (outcome: Outcome): ReadonlyArray<string> =>
  "written" in outcome ? [outcome.written] : [];

const writtenBy = (
  readings: Readonly<Record<"strict" | "lenient", ReadonlyArray<Reading>>>,
) => {
  const outcomeOf = ({ outcome }: Reading) => outcome;
  return Object.values(readings).flat().map(outcomeOf).flatMap(writtenIn);
};

/** Node's own resolution of each text stays below the folder. */
const checkStaysBelow = (
  resolve: (text: string) => string,
  folder: string,
  texts: ReadonlyArray<string>,
) => {
  assert.ok(texts.length > 0);
  for (const text of texts) {
    const resolved = resolve(text);
    assert.ok(resolved.startsWith(folder), JSON.stringify([text, resolved]));
  }
};

await test("Node keeps each accepted relative POSIX path below", () => {
  const plain = entriesOf(attacks.posix).flatMap(({ endpoint, text }) =>
    writtenBy(readPosixPath("rel", endpoint, text)),
  );
  const native = entriesOf(posixNativeAttacks).flatMap(({ endpoint, text }) =>
    writtenBy(readPosixNativePath("rel", endpoint, text)),
  );
  checkStaysBelow(inPosixBase, "/base/", [...plain, ...native]);
});

await test("Node keeps each accepted relative Windows path below", () => {
  const plain = entriesOf(attacks.win32).flatMap(({ endpoint, text }) =>
    writtenBy(readWin32Path("rel", endpoint, text)),
  );
  const native = entriesOf(attacks.win32).flatMap(({ endpoint, text }) =>
    writtenBy(readWindowsNativePath("rel", endpoint, text)),
  );
  checkStaysBelow(inWindowsBase, "C:\\base\\", [...plain, ...native]);
});

await test("an entry read with slashes stays in its folder on Windows", () => {
  const root = win32Paths.parse("abs", "dir", "C:\\base\\");
  const written = entriesOf(posixNativeAttacks).flatMap(
    ({ endpoint, text }) => {
      const entry = posixPaths.safeParseLenient("rel", endpoint, text);
      if (!entry.success) return [];
      const target = win32Paths.safeRender(append(root, entry.data));
      assert.ok(target.success);
      return [target.data];
    },
  );
  checkStaysBelow(inWindowsBase, "C:\\base\\", written);
});
