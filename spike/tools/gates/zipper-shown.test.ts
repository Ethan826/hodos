import assert from "node:assert/strict";
import { test } from "node:test";
import { inspect } from "node:util";
import { posix } from "../../src/facade/index.ts";
import { integer, param } from "../../src/facade/routes/index.ts";
import {
  children,
  routeTree,
  tree,
  zipper,
} from "../../src/facade/zipper/index.ts";

await test("console.log shows the names of a tree and of a zipper", () => {
  const file = tree("posix", 80);
  const folder = tree("posix", 0, [[posix.segment("a.ts"), file]]);
  assert.equal(
    inspect(folder),
    "{ kind: 'posix', value: 0, names: [ 'a.ts' ] }",
  );
  assert.deepEqual(
    children(zipper(folder)).map(each => inspect(each)),
    ["{ kind: 'posix', segments: [ 'a.ts' ], value: 80 }"],
  );
  const leaf = routeTree(1);
  assert.equal(
    inspect(
      routeTree(0, [
        ["id", leaf],
        [param("id", integer), leaf],
      ]),
    ),
    "{ kind: 'route', value: 0, names: [ 'id', { parameter: 'id' } ] }",
  );
});

await test("equal trees are equal, and others are not", () => {
  assert.deepEqual(tree("posix", 1), tree("posix", 1));
  assert.notDeepEqual(tree("posix", 1), tree("posix", 2));
  assert.notDeepEqual(tree("posix", 1), tree("win32", 1));
});
