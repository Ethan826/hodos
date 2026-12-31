import assert from "node:assert/strict";
import { test } from "node:test";
import type { Segment, Target } from "../../src/facade/index.ts";
import { posix, posixPaths, url, win32 } from "../../src/facade/index.ts";
import { integer, param, pattern } from "../../src/facade/routes/index.ts";
import type { SafeResult, Zipper } from "../../src/facade/zipper/index.ts";
import {
  extract,
  map,
  replace,
  routeTree,
  safeDown,
  safeRouteTo,
  safeSequence,
  safeTraverse,
  sequenceAsync,
  traverseAsync,
  tree,
  zipper,
} from "../../src/facade/zipper/index.ts";
import { untyped } from "../format/returns.ts";
import { dataOf } from "./zipper-subjects.ts";

// What the four functions that run a step do with each kind of tree, and with
// values that TypeScript refuses but a value of type `any` can still bring.

const leaf = tree("posix", 1);
const top = zipper(tree("posix", 0, [[posix.segment("a"), leaf]]));

const refused = (code: string) => ({
  name: "Error",
  message: "Hodos refused the input: " + code,
  cause: { code },
});

const noZippers = [undefined, null, 1, "a", {}, [], leaf, structuredClone(top)];

// The two for promises throw at once too, and give no rejected promise.
for (const [name, call] of Object.entries({
  safeTraverse,
  safeSequence,
  traverseAsync,
  sequenceAsync,
}))
  await test(name + " throws for a value that is no zipper", () => {
    for (const other of noZippers)
      assert.throws(() => untyped(call, other, Number), refused("NotAZipper"));
  });

for (const [name, call] of Object.entries({ safeTraverse, traverseAsync }))
  await test(name + " throws for a step that is no function", () => {
    for (const other of [undefined, null, 1, {}])
      assert.throws(() => untyped(call, top, other), refused("NotAFunction"));
    // The zipper is checked first.
    assert.throws(() => untyped(call, null, null), refused("NotAZipper"));
  });

await test("the step is checked before the limit", () => {
  const options = { concurrency: 0 };
  assert.throws(
    () => untyped(traverseAsync, top, null, options),
    refused("NotAFunction"),
  );
});

await test("a limit of another type is refused", () => {
  for (const concurrency of ["2", null, {}, 2 ** 53])
    assert.throws(
      () => untyped(traverseAsync, top, Number, { concurrency }),
      refused("InvalidConcurrency"),
    );
});

const succeed = <A>(data: A): SafeResult<A, never> => ({ success: true, data });

await test("an error of the step reaches the caller as it is", async () => {
  const error = new Error("from the step");
  const throwing = (): never => assert.fail(error);
  const isSame = (thrown: unknown) => thrown === error;
  assert.throws(() => safeTraverse(top, throwing), isSame);
  await assert.rejects(traverseAsync(top, throwing), isSame);
  const refusing = () => Promise.reject<number>(error);
  await assert.rejects(traverseAsync(top, refusing), isSame);
});

await test("a step can give undefined as a value", async () => {
  const missing: ReadonlyMap<string, number> = new Map();
  const find = () => missing.get("a");
  const below = (all: Zipper<Segment<"posix">, number | undefined>) =>
    extract(dataOf(safeDown(all, posix.segment("a"))));
  const now = dataOf(safeTraverse(top, () => succeed(find())));
  assert.equal(below(now), undefined);
  const later = await traverseAsync(top, () => Promise.resolve(find()));
  assert.equal(below(later), undefined);
});

/** Checks the names and the kind of the tree after each of the four. */
const keepsNameKind = <T extends Target>(target: T, name: Segment<T>) => {
  const focused = zipper(tree(target, 0, [[name, tree(target, 1)]]));
  const other = tree(target, "other");
  return async () => {
    for (const texts of [
      dataOf(safeTraverse(focused, value => succeed(String(value)))),
      dataOf(safeSequence(map(focused, value => succeed(String(value))))),
      await traverseAsync(focused, value => Promise.resolve(String(value))),
      await sequenceAsync(
        map(focused, value => Promise.resolve(String(value))),
      ),
    ]) {
      assert.equal(extract(dataOf(safeDown(texts, name))), "1");
      // `replace` refuses a tree whose names are of another kind.
      assert.equal(extract(replace(texts, other)), "other");
    }
  };
};

for (const [target, check] of Object.entries({
  posix: keepsNameKind("posix", posix.segment("a")),
  win32: keepsNameKind("win32", win32.segment("a")),
  url: keepsNameKind("url", url.segment("a")),
  native: keepsNameKind("native", posixPaths.segment("a")),
}))
  await test("a traversal keeps the kind of the names: " + target, check);

await test("a traversal keeps the way in a tree of routes", async () => {
  const userId = param("userId", integer);
  const site = zipper(
    routeTree(0, [["users", routeTree(1, [[userId, routeTree(2)]])]]),
  );
  const one = dataOf(safeDown(dataOf(safeDown(site, "users")), userId));
  for (const texts of [
    dataOf(safeTraverse(one, value => succeed(String(value)))),
    await traverseAsync(one, value => Promise.resolve(String(value))),
  ]) {
    assert.equal(extract(texts), "2");
    assert.equal(pattern(dataOf(safeRouteTo(texts))), "/users/:userId");
  }
});
