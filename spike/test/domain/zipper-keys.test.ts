import assert from "node:assert/strict";
import { test } from "node:test";
import { nameTaken, secondParameter } from "../../src/domain/invalid-zipper.ts";
import { none } from "../../src/domain/option.ts";
import { fail } from "../../src/domain/result.ts";
import type { PathParameter } from "../../src/domain/route-pieces.ts";
import type { Tree } from "../../src/domain/tree.ts";
import { entriesOf } from "../../src/domain/tree.ts";
import { insert, rename } from "../../src/domain/zipper-edits.ts";
import { atTop, down, extract, root, up } from "../../src/domain/zipper.ts";
import { folder, make, parameter } from "./shared-keys.ts";
import { dataOf, present } from "./small-trees.ts";

const namesOf = (tree: Tree<PathParameter, number>) =>
  entriesOf(tree).map(({ name }) => name.name);

const leaf = dataOf(make(5, []));

await test("down goes to the very name only", () => {
  assert.equal(extract(present(down(parameter("q1"))(atTop(folder)))), 1);
  assert.deepEqual(down(parameter("q2"))(atTop(folder)), none());
});

await test("insert refuses a key that is there, and says why", () => {
  const top = atTop(folder);
  assert.deepEqual(
    insert(parameter("q2"), leaf)(top),
    fail(secondParameter("q1", "q2")),
  );
  assert.deepEqual(insert(parameter("a2"), leaf)(top), fail(nameTaken()));
  const grown = dataOf(insert(parameter("c1"), leaf)(top));
  assert.deepEqual(namesOf(root(grown)), ["a1", "q1", "b1", "c1"]);
});

await test("rename may keep the key, but not take another's", () => {
  const second = present(down(parameter("q1"))(atTop(folder)));
  const first = present(down(parameter("a1"))(atTop(folder)));
  assert.deepEqual(
    rename(parameter("q2"))(first),
    fail(secondParameter("q1", "q2")),
  );
  assert.deepEqual(rename(parameter("b2"))(first), fail(nameTaken()));
  const renamed = present(up(dataOf(rename(parameter("q2"))(second))));
  assert.deepEqual(namesOf(root(renamed)), ["a1", "q2", "b1"]);
  assert.equal(extract(present(down(parameter("q2"))(renamed))), 1);
  assert.deepEqual(down(parameter("q1"))(renamed), none());
});
