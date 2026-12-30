import assert from "node:assert/strict";
import { test } from "node:test";
import { integer, param, pattern } from "../../src/facade/routes/index.ts";
import type { RouteName, Zipper } from "../../src/facade/zipper/index.ts";
import {
  children,
  extend,
  extract,
  routeTree,
  safeInsert,
  safeRouteTo,
  safeTraverse,
  zipper,
} from "../../src/facade/zipper/index.ts";
import { dataOf } from "./zipper-subjects.ts";

// Trees of routes with `extend` and with `traverse`.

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
  const titles: Readonly<Record<string, string>> = {
    "/": "Home",
    "/users": "Users",
  };
  const load = (path: string) =>
    path in titles
      ? ({ success: true, data: titles[path] } as const)
      : ({ success: false, error: `no title for ${path}` } as const);
  const small = zipper(routeTree(0, [["users", routeTree(0)]]));
  const loaded = dataOf(safeTraverse(extend(small, patternTo), load));
  assert.deepEqual(valuesIn(loaded), ["Home", "Users"]);
  const missing = dataOf(safeInsert(small, "new", routeTree(0)));
  assert.deepEqual(safeTraverse(extend(missing, patternTo), load), {
    success: false,
    error: "no title for /new",
  });
});
