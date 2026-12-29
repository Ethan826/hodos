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
import { render as renderPosix } from "../../src/format/posix-render.ts";
import { render as renderUrl } from "../../src/format/url-render.ts";
import { render as renderWindows } from "../../src/format/win32-render.ts";
import { win32, windowsRoots } from "../domain/fixtures.ts";
import { smallPaths } from "../domain/small-paths.ts";

const law = async <T extends Target>(
  label: string,
  constructors: Constructors<T>,
  roots: ReadonlyArray<Path<T, Anchor, DirectoryEndpoint<T>>>,
  render: (path: AnyPath<T>) => string,
) => {
  const first = smallPaths(constructors, roots).paths;
  const second = smallPaths(constructors, roots).paths;
  await test(label + " equality agrees with render", () => {
    for (const left of first)
      for (const right of second)
        assert.equal(equals(left, right), render(left) === render(right));
  });
};

await law("POSIX", posix, [posix.empty, posix.root], renderPosix);
await law("URL", url, [url.empty, url.root], renderUrl);
await law("Windows", win32, [win32.empty, ...windowsRoots], renderWindows);
