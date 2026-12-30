import assert from "node:assert/strict";
import { test } from "node:test";
import type { Constructors } from "../../src/domain/constructors.ts";
import type { AnyPath, Path } from "../../src/domain/path.ts";
import { equals } from "../../src/domain/path.ts";
import type {
  Anchor,
  DirectoryEndpoint,
  Target,
} from "../../src/domain/target.ts";
import * as posix from "../../src/domain/posix.ts";
import * as url from "../../src/domain/url.ts";
import { win32, windowsRoots } from "./fixtures.ts";
import { smallPaths } from "./small-paths.ts";

const laws = async <T extends Target>(
  label: string,
  constructors: Constructors<T>,
  roots: ReadonlyArray<Path<T, Anchor, DirectoryEndpoint<T>>>,
) => {
  const first = smallPaths(constructors, roots);
  const second = smallPaths(constructors, roots);
  const paths = [...first.paths, ...second.paths];

  await test(
    label + " equality is reflexive, including independent paths",
    () => {
      for (const [index, left] of first.paths.entries()) {
        const right = second.paths[index];
        assert.ok(right !== undefined);
        assert.notEqual(left, right);
        assert.equal(equals(left, left), true);
        assert.equal(equals(left, right), true);
      }
    },
  );

  await test(label + " equality is symmetric", () => {
    for (const left of paths)
      for (const right of paths)
        assert.equal(equals(left, right), equals(right, left));
  });

  await test(label + " equality is transitive", () => {
    for (const middle of paths) {
      const equalsMiddle = (left: AnyPath<T>) => equals(left, middle);
      const middleEquals = (right: AnyPath<T>) => equals(middle, right);
      const predecessors = paths.filter(equalsMiddle);
      const successors = paths.filter(middleEquals);
      for (const left of predecessors)
        for (const right of successors) assert.equal(equals(left, right), true);
    }
  });

  await test(label + " equality distinguishes paths", () => {
    for (const [leftIndex, left] of first.paths.entries())
      for (const [rightIndex, right] of second.paths.entries())
        assert.equal(equals(left, right), leftIndex === rightIndex);
  });
};

await laws("POSIX", posix, [posix.empty, posix.root]);
await laws("URL", url, [url.empty, url.root]);
await laws("Windows", win32, [win32.empty, ...windowsRoots]);
