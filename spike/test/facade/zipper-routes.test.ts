import assert from "node:assert/strict";
import { test } from "node:test";
import type { Segment, Target } from "../../src/facade/index.ts";
import { posix, posixPaths, url, win32 } from "../../src/facade/index.ts";
import {
  append,
  integer,
  oneOf,
  optional,
  param,
  pattern,
  route,
  safeRender,
  text,
} from "../../src/facade/routes/index.ts";
import type {
  NamedTree,
  RouteName,
  Zipper,
} from "../../src/facade/zipper/index.ts";
import {
  extract,
  root,
  routeTree,
  safeDown,
  safeInsert,
  safeRename,
  safeRouteTo,
  safeRouteTree,
  tree,
  zipper,
} from "../../src/facade/zipper/index.ts";
import { untyped } from "../format/returns.ts";
import { dataOf } from "./zipper-subjects.ts";

type Site<A> = Zipper<RouteName, A>;

const userId = param("userId", integer);
const site = zipper(
  routeTree("home", [
    [
      "users",
      routeTree("all users", [
        [userId, routeTree("one user", [["settings", routeTree("settings")]])],
        ["userId", routeTree("a fixed name")],
        [":userId", routeTree("a fixed name with a colon")],
      ]),
    ],
  ]),
);

const failure = (code: string) => ({ success: false, error: { code } });
const users = dataOf(safeDown(site, "users"));
const patternTo = (focused: Site<unknown>) =>
  pattern(dataOf(safeRouteTo(focused)));
await test("down takes a text for a fixed name, or the parameter", () => {
  const one = dataOf(safeDown(users, userId));
  assert.equal(extract(one), "one user");
  assert.equal(extract(dataOf(safeDown(one, "settings"))), "settings");
  assert.deepEqual(safeDown(one, "other"), failure("MissingEntry"));
});

await test("a fixed name and a parameter with one text are apart", () => {
  assert.equal(extract(dataOf(safeDown(users, "userId"))), "a fixed name");
  assert.equal(
    extract(dataOf(safeDown(users, ":userId"))),
    "a fixed name with a colon",
  );
  assert.equal(patternTo(dataOf(safeDown(users, userId))), "/users/:userId");
  assert.equal(patternTo(dataOf(safeDown(users, "userId"))), "/users/userId");
});

await test("a parameter is found by its name and its very conversion", () => {
  const again = param("userId", integer);
  assert.equal(extract(dataOf(safeDown(users, again))), "one user");
  const others = [param("userId", text), param("id", integer)];
  for (const other of others)
    assert.deepEqual(safeDown(users, other), failure("MissingEntry"));
  // Two calls of `oneOf` give two conversions, which nothing can compare.
  const kind = param("kind", oneOf("a", "b"));
  const shop = zipper(routeTree(0, [[kind, routeTree(1)]]));
  assert.equal(extract(dataOf(safeDown(shop, kind))), 1);
  const same = param("kind", oneOf("a", "b"));
  assert.deepEqual(safeDown(shop, same), failure("MissingEntry"));
});

await test("the route of an entry writes a URL", () => {
  const settings = dataOf(
    safeDown(dataOf(safeDown(users, userId)), "settings"),
  );
  const found = dataOf(safeRouteTo(settings));
  assert.deepEqual(safeRender(found, { path: { userId: 7 }, query: {} }), {
    success: true,
    data: "/users/7/settings",
  });
  // TypeScript cannot check the value without the way. The conversion does.
  const loose: Site<string> = settings;
  const unknown = dataOf(safeRouteTo(loose));
  assert.equal(
    safeRender(unknown, { path: { userId: "7" }, query: {} }).success,
    false,
  );
  const paged = append(found, route([], { page: optional(integer) }));
  assert.equal(pattern(paged), "/users/:userId/settings");
});

await test("the route of a tree of routes at the top is /", () => {
  assert.equal(patternTo(site), "/");
});

/** The top of a small tree of files, and the entry below it. */
const placesIn = <T extends Target>(target: T, name: Segment<T>) => {
  const top = zipper(tree(target, 0, [[name, tree(target, 1)]]));
  return [top, dataOf(safeDown(top, name))];
};

for (const [target, places] of Object.entries({
  posix: placesIn("posix", posix.segment("a")),
  win32: placesIn("win32", win32.segment("a")),
  url: placesIn("url", url.segment("a")),
  native: placesIn("native", posixPaths.segment("a")),
}))
  await test("a zipper over files has no route: " + target, () => {
    for (const focused of places)
      assert.deepEqual(untyped(safeRouteTo, focused), failure("NotAZipper"));
  });

const second = (...names: ReadonlyArray<string>) => ({
  success: false,
  error: { code: "SecondParameter", names },
});

await test("a list with a second parameter names both", () => {
  const leaf = routeTree(0);
  const others = [param("name", text), param("userId", text), userId];
  for (const other of others) {
    const list: ReadonlyArray<NamedTree<RouteName, number>> = [
      ["new", leaf],
      [userId, leaf],
      ["old", leaf],
      [other, leaf],
      [param("third", text), leaf],
    ];
    assert.deepEqual(safeRouteTree(0, list), second("userId", other.name));
  }
  // The rule does not ask what the conversions accept.
  const words: ReadonlyArray<NamedTree<RouteName, number>> = [
    [param("a", oneOf("x")), leaf],
    [param("b", oneOf("y")), leaf],
  ];
  assert.deepEqual(safeRouteTree(0, words), second("a", "b"));
  assert.throws(() => routeTree(0, words), {
    message: "Hodos refused the input: SecondParameter",
  });
  // A fixed name that comes twice keeps its own code.
  const fixed: ReadonlyArray<NamedTree<RouteName, number>> = [
    ["a", leaf],
    ["a", leaf],
  ];
  assert.deepEqual(safeRouteTree(0, fixed), {
    success: false,
    error: { code: "RepeatedName", position: 0 },
  });
});

await test("insert and rename refuse a second parameter by name", () => {
  const name = param("name", text);
  const leaf = routeTree("x");
  assert.deepEqual(safeInsert(users, name, leaf), second("userId", "name"));
  assert.deepEqual(safeInsert(users, userId, leaf), second("userId", "userId"));
  assert.deepEqual(safeInsert(users, "userId", leaf), failure("NameTaken"));
  const fixed = dataOf(safeDown(users, "userId"));
  assert.deepEqual(safeRename(fixed, name), second("userId", "name"));
  assert.deepEqual(safeRename(fixed, ":userId"), failure("NameTaken"));
  const one = dataOf(safeDown(users, userId));
  const renamed = dataOf(safeRename(one, name));
  assert.equal(patternTo(renamed), "/users/:name");
  const back = zipper(root(renamed));
  assert.deepEqual(
    safeDown(dataOf(safeDown(back, "users")), userId),
    failure("MissingEntry"),
  );
});

await test("a parameter name twice on the way has a tree and no route", () => {
  const id = param("id", integer);
  const twice = zipper(
    routeTree(0, [
      [id, routeTree(1, [["orders", routeTree(2, [[id, routeTree(3)]])]])],
    ]),
  );
  const orders = dataOf(safeDown(dataOf(safeDown(twice, id)), "orders"));
  assert.equal(patternTo(orders), "/:id/orders");
  // TypeScript refuses this one if it knows the way.
  const again: Site<number> = dataOf(safeDown(orders, id));
  assert.deepEqual(safeRouteTo(again), {
    success: false,
    error: { code: "RepeatedName", name: "id" },
  });
});

await test("a name that no URL can have is refused", () => {
  const leaf = routeTree(0);
  for (const bad of ["", "..", "a/b"]) {
    assert.deepEqual(safeDown(site, bad), failure("NotAName"));
    assert.deepEqual(safeRouteTree(0, [[bad, leaf]]), {
      success: false,
      error: { code: "NotAnEntry", position: 0 },
    });
  }
  const files = tree("posix", 0);
  assert.deepEqual(
    untyped(safeInsert, site, "files", files),
    failure("NotATree"),
  );
  assert.deepEqual(
    untyped(safeDown, site, posix.segment("users")),
    failure("NotAName"),
  );
});
