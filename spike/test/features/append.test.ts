import assert from "node:assert/strict";
import { test } from "node:test";
import type { Constructors } from "../../src/domain/constructors.ts";
import type { Path } from "../../src/domain/path.ts";
import type {
  Anchor,
  DirectoryEndpoint,
  Endpoint,
  Target,
} from "../../src/domain/target.ts";
import * as posix from "../../src/domain/posix.ts";
import * as url from "../../src/domain/url.ts";
import { append } from "../../src/features/append.ts";
import {
  rootedPartsOf as partsOf,
  win32,
  windowsRoots,
} from "../domain/fixtures.ts";
import type { Composable } from "../domain/law-suite.ts";
import { checkTriples, labelOf, lawSuite } from "../domain/law-suite.ts";

const curried = <T extends Target, A extends Anchor, E extends Endpoint<T>>(
  base: Path<T, A, DirectoryEndpoint<T>>,
  child: Path<T, "rel", E>,
) => append(child)(base);

/** Both call styles must give the same path for every generated triple. */
const styleSuite = async <T extends Target>(
  label: string,
  constructors: Constructors<T>,
  root: Path<T, "abs", DirectoryEndpoint<T>>,
) => {
  const checkStyles = ({ base, child }: Composable<T>) => {
    assert.deepEqual(
      partsOf(append(child)(base)),
      partsOf(append(base, child)),
    );
  };
  const run = async () => {
    await checkTriples(constructors, root, checkStyles);
  };
  await test(label + " curried and direct equivalence", run);
};

await lawSuite<"posix">("POSIX direct", posix, append, posix.root);
await styleSuite<"posix">("POSIX direct", posix, posix.root);
await lawSuite<"posix">("POSIX curried", posix, curried, posix.root);
await styleSuite<"posix">("POSIX curried", posix, posix.root);
await lawSuite<"url">("URL direct", url, append, url.root);
await styleSuite<"url">("URL direct", url, url.root);
await lawSuite<"url">("URL curried", url, curried, url.root);
await styleSuite<"url">("URL curried", url, url.root);
for (const root of windowsRoots) {
  const label = labelOf(root);
  await lawSuite<"win32">(label + " direct", win32, append, root);
  await styleSuite<"win32">(label + " direct", win32, root);
  await lawSuite<"win32">(label + " curried", win32, curried, root);
  await styleSuite<"win32">(label + " curried", win32, root);
}
