import assert from "node:assert/strict";
import { test } from "node:test";
import { Result } from "effect";
import * as E from "fp-ts/lib/Either.js";
import { err } from "neverthrow";
import * as forEffect from "../../src/facade/effect/zipper/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/zipper/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/zipper/index.ts";
import {
  integer,
  param,
  pattern,
  text,
} from "../../src/facade/routes/index.ts";
import type {
  NamedTree,
  RouteName,
  SafeResult,
  Zipper,
} from "../../src/facade/zipper/index.ts";
import {
  children,
  extend,
  extract,
  routeTree,
  safeDown,
  safeInsert,
  safeRouteTo,
  safeTraverse,
  zipper,
} from "../../src/facade/zipper/index.ts";
import { dataOf } from "./zipper-subjects.ts";

// Trees of routes with `extend`, with `traverse`, and in the adapters.

type Site<A> = Zipper<RouteName, A>;

const userId = param("userId", integer);
const patternTo = (focused: Site<unknown>) =>
  pattern(dataOf(safeRouteTo(focused)));
/** The values of a tree, in the order of an indented list. */
const valuesIn = <A>(focused: Site<A>): ReadonlyArray<A> => [
  extract(focused),
  ...children(focused).flatMap(valuesIn),
];

await test("extend gives every entry its own pattern", () => {
  // No router reads a colon in a fixed name alike, so this tree has none.
  const plain = zipper(
    routeTree(0, [
      [
        "users",
        routeTree(0, [[userId, routeTree(0, [["edit", routeTree(0)]])]]),
      ],
      ["about", routeTree(0)],
    ]),
  );
  assert.deepEqual(valuesIn(extend(plain, patternTo)), [
    "/",
    "/users",
    "/users/:userId",
    "/users/:userId/edit",
    "/about",
  ]);
});

await test("extend works out what traverse then loads", () => {
  const titles: ReadonlyMap<string, string> = new Map([
    ["/", "Home"],
    ["/users", "Users"],
  ]);
  const load = (path: string): SafeResult<string, string> => {
    const title = titles.get(path);
    return title === undefined
      ? { success: false, error: `no title for ${path}` }
      : { success: true, data: title };
  };
  const small = zipper(routeTree(0, [["users", routeTree(0)]]));
  const loaded = dataOf(safeTraverse(extend(small, patternTo), load));
  assert.deepEqual(valuesIn(loaded), ["Home", "Users"]);
  const missing = dataOf(safeInsert(small, "new", routeTree(0)));
  assert.deepEqual(safeTraverse(extend(missing, patternTo), load), {
    success: false,
    error: "no title for /new",
  });
});

await test("the adapters name both parameters too", () => {
  const name = param("name", text);
  const leaf = routeTree("x");
  const users = zipper(
    routeTree("all users", [
      [userId, leaf],
      ["userId", leaf],
    ]),
  );
  const tagged = { _tag: "SecondParameter", names: ["userId", "name"] };
  const error = { code: "SecondParameter", names: ["userId", "name"] };
  assert.deepEqual(forEffect.insert(users, name, leaf), Result.fail(tagged));
  assert.deepEqual(forFpTs.insert(name, leaf)(users), E.left(tagged));
  assert.deepEqual(forNeverthrow.insert(users, name, leaf), err(error));
  const fixed = dataOf(safeDown(users, "userId"));
  assert.deepEqual(forEffect.rename(fixed, name), Result.fail(tagged));
  assert.deepEqual(forFpTs.rename(name)(fixed), E.left(tagged));
  assert.deepEqual(forNeverthrow.rename(fixed, name), err(error));
  const list: ReadonlyArray<NamedTree<RouteName, string>> = [
    [userId, leaf],
    [name, leaf],
  ];
  assert.deepEqual(forEffect.routeTree("", list), Result.fail(tagged));
  assert.deepEqual(forFpTs.routeTree("", list), E.left(tagged));
  assert.deepEqual(forNeverthrow.routeTree("", list), err(error));
});
