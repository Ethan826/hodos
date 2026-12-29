import assert from "node:assert/strict";
import { test } from "node:test";
import { single } from "../../src/domain/conversion.ts";
import {
  missingEntry,
  nameTaken,
  repeatedName,
  secondParameter,
} from "../../src/domain/invalid-zipper.ts";
import { notAName } from "../../src/domain/name-kind.ts";
import { none, some } from "../../src/domain/option.ts";
import { fail, succeed } from "../../src/domain/result.ts";
import { describeRoute, routeParts } from "../../src/domain/route.ts";
import { routeKind } from "../../src/domain/route-tree-name.ts";
import { entriesOf } from "../../src/domain/tree.ts";
import { atTop, extract, focusOf } from "../../src/domain/zipper.ts";
import type { NamedTree } from "../../src/features/checked-trees.ts";
import { routeTreeOf } from "../../src/features/checked-trees.ts";
import {
  goDown,
  insertEntry,
  renameFocus,
  replaceFocus,
} from "../../src/features/checked-zippers.ts";
import { routeAt } from "../../src/features/route-of-zipper.ts";
import type { PathPiece } from "../../src/domain/route-pieces.ts";
import { dataOf, segment, treeWith } from "../domain/small-trees.ts";
import { untyped } from "../domain/untyped.ts";

const conversion = () =>
  single<string>({
    read: succeed,
    write: value => succeed(String(value)),
    choices: [],
    equals: Object.is,
  });
const id = { name: "id", as: conversion() };
const tab = { name: "tab", as: conversion() };
/** The same name as `id`, with a conversion that works alike. */
const twin = { name: "id", as: conversion() };
/** Another name, with the very conversion of `id`. */
const renamedId = { name: "key", as: id.as };

const make = (
  value: number,
  children: ReadonlyArray<NamedTree<PathPiece, number>> = [],
) => routeTreeOf(value, children);
const leaf = dataOf(make(1));
const site = dataOf(
  make(0, [
    ["users", dataOf(make(2, [[id, dataOf(make(3, [[tab, leaf]]))]]))],
    ["id", leaf],
  ]),
);

await test("the route to an entry has the names on the way", () => {
  const users = dataOf(goDown(atTop(site), "users"));
  const one = dataOf(goDown(users, { ...id }));
  assert.equal(extract(one), 3);
  const deep = dataOf(goDown(one, tab));
  const route = routeParts(dataOf(routeAt(deep)));
  const expected = dataOf(describeRoute(["users", id, tab], {}));
  assert.deepEqual(route.path, routeParts(expected).path);
  assert.deepEqual(route.query, []);
  assert.equal(route.hasTrailingSlash, false);
  assert.deepEqual(routeParts(dataOf(routeAt(atTop(site)))).path, []);
});

await test("a route with a parameter name twice is refused", () => {
  const inner = dataOf(make(0, [[id, leaf]]));
  const outer = atTop(dataOf(make(0, [[id, inner]])));
  const twice = dataOf(goDown(dataOf(goDown(outer, id)), id));
  assert.deepEqual(routeAt(twice), describeRoute([id, id], {}));
  assert.ok("failure" in routeAt(twice));
});

await test("a parameter is found by its name and its very conversion", () => {
  const users = dataOf(goDown(atTop(site), "users"));
  for (const other of [twin, renamedId, tab, "id"])
    assert.deepEqual(goDown(users, other), fail(missingEntry()));
  // A fixed name and a parameter that are written alike are apart.
  assert.equal(extract(dataOf(goDown(atTop(site), "id"))), 1);
  assert.deepEqual(goDown(atTop(site), id), fail(missingEntry()));
});

await test("a second parameter is refused with both names", () => {
  const both = fail(secondParameter("id", "tab"));
  assert.deepEqual(
    make(0, [
      [id, leaf],
      ["a", leaf],
      [tab, leaf],
    ]),
    both,
  );
  assert.deepEqual(
    make(0, [
      [id, leaf],
      [id, leaf],
    ]),
    fail(secondParameter("id", "id")),
  );
  assert.deepEqual(
    make(0, [
      ["a", leaf],
      ["a", leaf],
    ]),
    fail(repeatedName(0)),
  );
  const users = dataOf(goDown(atTop(site), "users"));
  assert.deepEqual(insertEntry(users, tab, leaf), both);
  const settings = dataOf(insertEntry(users, "settings", leaf));
  const inside = dataOf(goDown(settings, "settings"));
  assert.deepEqual(renameFocus(inside, tab), both);
  assert.deepEqual(insertEntry(settings, "settings", leaf), fail(nameTaken()));
});

await test("a parameter may be renamed to another one in its place", () => {
  const users = dataOf(goDown(atTop(site), "users"));
  const renamed = dataOf(renameFocus(dataOf(goDown(users, id)), twin));
  const route = routeParts(dataOf(routeAt(renamed)));
  const expected = dataOf(describeRoute(["users", twin], {}));
  assert.deepEqual(route.path, routeParts(expected).path);
});

await test("a name that no route can have is refused", () => {
  for (const other of [
    "a/b",
    "",
    "..",
    1,
    null,
    { name: "id" },
    { ...id, x: 1 },
  ]) {
    assert.deepEqual(routeKind.admit(other), fail(notAName()));
    assert.deepEqual(
      untyped(routeTreeOf, 0, [[other, leaf]]),
      fail({ _tag: "NotAnEntry", position: 0 }),
    );
  }
});

await test('a text such as ":id" is a fixed name, and no parameter', () => {
  const text = dataOf(routeKind.admit(":id"));
  assert.equal(routeKind.show(text), ":id");
  const both = dataOf(
    make(0, [
      [":id", leaf],
      [id, leaf],
    ]),
  );
  assert.equal(entriesOf(both).length, 2);
  assert.deepEqual(goDown(atTop(site), ":id"), fail(missingEntry()));
});

await test("trees of files and of routes take no names of each other", () => {
  const files = atTop(treeWith(0, []));
  const routes = atTop(site);
  assert.deepEqual(goDown(routes, segment("users")), fail(notAName()));
  assert.deepEqual(goDown(files, id), fail(notAName()));
  assert.deepEqual(goDown(files, "users"), fail(notAName()));
  const notATree = fail({ _tag: "NotATree" });
  assert.deepEqual(untyped(replaceFocus, routes, focusOf(files)), notATree);
  assert.deepEqual(untyped(replaceFocus, files, site), notATree);
  assert.deepEqual(untyped(insertEntry, routes, "x", focusOf(files)), notATree);
  assert.deepEqual(untyped(insertEntry, files, segment("x"), site), notATree);
});

await test("only two parameters clash", () => {
  const parameter = dataOf(routeKind.admit(id));
  const fixed = dataOf(routeKind.admit("users"));
  assert.deepEqual(
    routeKind.clash(parameter, parameter),
    some(secondParameter("id", "id")),
  );
  assert.deepEqual(routeKind.clash(parameter, fixed), none());
  assert.deepEqual(routeKind.clash(fixed, parameter), none());
  assert.deepEqual(routeKind.clash(fixed, fixed), none());
});

await test("a parameter is shown by its name, and a fixed name as text", () => {
  assert.deepEqual(routeKind.show(dataOf(routeKind.admit(id))), {
    parameter: "id",
  });
  assert.equal(routeKind.show(dataOf(routeKind.admit("users"))), "users");
});
