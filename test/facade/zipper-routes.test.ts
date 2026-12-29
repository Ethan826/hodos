import assert from "node:assert/strict";
import { test } from "node:test";
import { Result } from "effect";
import * as E from "fp-ts/lib/Either.js";
import { err } from "neverthrow";
import * as forEffect from "../../src/facade/effect/zipper/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/zipper/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/zipper/index.ts";
import { posix } from "../../src/facade/index.ts";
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
  children,
  extend,
  extract,
  map,
  root,
  routeTree,
  safeDown,
  safeInsert,
  safeRename,
  safeRouteTo,
  safeRouteTree,
  safeTraverse,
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
/** The values of a tree, in the order of an indented list. */
const valuesIn = <A>(focused: Site<A>): ReadonlyArray<A> => [
  extract(focused),
  ...children(focused).flatMap(valuesIn),
];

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

await test("the adapters name both parameters too", () => {
  const name = param("name", text);
  const leaf = routeTree("x");
  const tagged = { _tag: "SecondParameter", names: ["userId", "name"] };
  const { error } = second("userId", "name");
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
    untyped(safeInsert, map(site, String), "files", files),
    failure("NotATree"),
  );
  assert.deepEqual(
    untyped(safeDown, site, posix.segment("users")),
    failure("NotAName"),
  );
});
