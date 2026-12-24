import assert from "node:assert/strict";
import { test } from "node:test";
import type { Constructors } from "../../src/domain/constructors.ts";
import type { Path } from "../../src/domain/path.ts";
import { equals } from "../../src/domain/path.ts";
import type {
  Anchor,
  DirectoryEndpoint,
  Endpoint,
  Target,
} from "../../src/domain/target.ts";
import * as posix from "../../src/domain/posix.ts";
import * as url from "../../src/domain/url.ts";
import { append } from "../../src/features/append.ts";
import { win32, windowsRoots } from "../domain/fixtures.ts";
import { smallPaths } from "../domain/small-paths.ts";

const law = async <T extends Target>(
  label: string,
  constructors: Constructors<T>,
  roots: ReadonlyArray<Path<T, Anchor, DirectoryEndpoint<T>>>,
) => {
  const first = smallPaths(constructors, roots);
  const second = smallPaths(constructors, roots);
  await test(label + " equality respects append", () => {
    for (const left of first.directories) {
      const equalBase = (right: Path<T, Anchor, DirectoryEndpoint<T>>) =>
        equals(left, right);
      for (const right of second.directories.filter(equalBase)) {
        for (const child of first.children) {
          const equalChild = (other: Path<T, "rel", Endpoint<T>>) =>
            equals(child, other);
          for (const other of second.children.filter(equalChild)) {
            const joined = append<T, Anchor, Endpoint<T>>(left, child);
            const same = append<T, Anchor, Endpoint<T>>(right, other);
            assert.equal(equals(joined, same), true);
          }
        }
      }
    }
  });
};

await law("POSIX", posix, [posix.empty, posix.root]);
await law("URL", url, [url.empty, url.root]);
await law("Windows", win32, [win32.empty, ...windowsRoots]);
