import assert from "node:assert/strict";
import { test } from "node:test";
import type { NativePaths } from "../../src/facade/index.ts";
import * as hodos from "../../src/facade/index.ts";
import type { Constructors } from "../../src/domain/constructors.ts";
import { succeed } from "../../src/domain/result.ts";
import { lawSuite } from "../domain/law-suite.ts";
import { smallPaths } from "../domain/small-paths.ts";

const { append, equals, posixPaths, win32Paths } = hodos;

/** Lets the domain suites use the service with their admitted fixture texts. */
const admittedFixtures = (paths: NativePaths): Constructors<"native"> => ({
  ...paths,
  segment: text => succeed(paths.segment(text)),
  directoryFrom: texts => succeed(paths.directoryFrom(texts)),
});

await test("native append obeys the existing composition laws", async () => {
  const roots = [
    posixPaths.parse("abs", "dir", "/"),
    win32Paths.parse("abs", "dir", "C:\\"),
    win32Paths.parse("abs", "dir", "\\\\server\\docs\\"),
  ];
  for (const root of roots) {
    const description = JSON.stringify(posixPaths.rootOf(root));
    await lawSuite<"native">(
      "Native append at " + description,
      admittedFixtures(posixPaths),
      append,
      root,
    );
  }
});

await test("native equality distinguishes roots with equal names", () => {
  const relative = posixPaths.empty;
  const roots = [
    posixPaths.parse("abs", "dir", "/"),
    win32Paths.parse("abs", "dir", "C:\\"),
    win32Paths.parse("abs", "dir", "D:\\"),
    win32Paths.parse("abs", "dir", "\\\\server\\docs\\"),
    win32Paths.parse("abs", "dir", "\\\\server\\other\\"),
  ];
  const first = smallPaths<"native">(admittedFixtures(posixPaths), [
    relative,
    ...roots,
  ]);
  const second = smallPaths<"native">(admittedFixtures(win32Paths), [
    relative,
    ...roots,
  ]);
  for (const [leftIndex, left] of first.paths.entries()) {
    assert.ok(equals(left, left));
    for (const [rightIndex, right] of second.paths.entries()) {
      assert.equal(equals(left, right), leftIndex === rightIndex);
      assert.equal(equals(right, left), leftIndex === rightIndex);
    }
  }
});

await test("native equality is transitive and append respects it", () => {
  const left = posixPaths.directoryFrom(["Reports"]);
  const middle = win32Paths.parse("rel", "dir", "Reports\\");
  const right = posixPaths.parse("rel", "dir", "Reports/");
  assert.ok(equals(left, middle));
  assert.ok(equals(middle, right));
  assert.ok(equals(left, right));
  const file = posixPaths.file(win32Paths.segment("Summary"));
  const sameFile = win32Paths.parse("rel", "file", "Summary");
  assert.ok(equals(file, sameFile));
  assert.ok(equals(append(left, file), append(right, sameFile)));
});
