import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkRoute,
  describeRoute,
  joinRoutes,
} from "../../src/domain/route.ts";
import { conversion } from "../../src/format/conversion.ts";
import { integer, text } from "../../src/format/conversions.ts";
import { parseRoute, parseRouteLenient } from "../../src/format/route-parse.ts";
import { patternOf } from "../../src/format/route-pattern.ts";
import { renderRoute } from "../../src/format/route-render.ts";
import { untyped } from "./returns.ts";
import { routeOf, successOf } from "./route-fixtures.ts";

const user = routeOf(["u", { name: "id", as: integer }]);

/** Values that are no route and no conversion. */
const strangers: ReadonlyArray<unknown> = [
  undefined,
  null,
  7,
  "/u",
  {},
  [],
  () => user,
  structuredClone({ ...user }),
];

await test("a copy or heir of a route keeps its checked data", () => {
  const heir: unknown = Object.create(user);
  for (const route of [heir, { ...user }]) {
    assert.deepEqual(untyped(checkRoute, route), {
      _tag: "Success",
      success: route,
    });
    assert.deepEqual(untyped(renderRoute, route, { path: { id: 7 } }), {
      _tag: "Success",
      success: "/u/7",
    });
  }
});

await test("a value that is no route is refused by every function", () => {
  const refused = { _tag: "Failure", failure: { _tag: "NotARoute" } };
  for (const stranger of [...strangers, integer]) {
    const answers = [
      untyped(checkRoute, stranger),
      untyped(renderRoute, stranger, {}),
      untyped(parseRoute, stranger, "/u"),
      untyped(parseRouteLenient, stranger, "/u"),
      untyped(patternOf, stranger),
      untyped(joinRoutes, stranger, user),
      untyped(joinRoutes, user, stranger),
    ];
    for (const answer of answers) assert.deepEqual(answer, refused);
  }
});

await test("the route is checked before the text and the values", () => {
  assert.deepEqual(untyped(parseRoute, {}, 7), untyped(parseRoute, {}, "/"));
  assert.deepEqual(untyped(renderRoute, {}, 7), untyped(renderRoute, {}, {}));
});

await test("no failure repeats a name that was refused", () => {
  const secret = "s3cret/";
  const answers = [
    describeRoute(["u", secret], {}),
    describeRoute([{ name: secret, as: text }], {}),
    describeRoute([], { [`${secret}\ud800`]: text }),
    renderRoute(user, { path: { id: 1, [secret]: 1 } }),
    renderRoute(user, { path: { id: secret } }),
    parseRoute(user, `/u/${secret}`),
    parseRoute(user, `/u/7?${secret}=${secret}`),
  ];
  for (const answer of answers) {
    assert.ok("failure" in answer);
    assert.doesNotMatch(JSON.stringify(answer), /s3cret/u);
  }
});

/** A conversion whose methods need their object, for `$2` or `€2`. */
class Money {
  readonly #sign: string;
  constructor(sign: string) {
    this.#sign = sign;
  }
  read(written: string) {
    return written.startsWith(this.#sign)
      ? ({ success: true, data: Number(written.slice(1)) } as const)
      : ({ success: false, error: "money" } as const);
  }
  write(value: number) {
    return this.#sign + String(value);
  }
}

await test("a conversion can be an object with methods", () => {
  const route = routeOf([], { x: conversion(new Money("$")) });
  assert.deepEqual(successOf(parseRoute(route, "/?x=%242")).query, { x: 2 });
  assert.equal(successOf(renderRoute(route, { query: { x: 2 } })), "/?x=%242");
});

await test("a function can hold the two functions of a conversion", () => {
  const read = (data: string) => ({ success: true, data }) as const;
  const holder = Object.assign(() => 0, { read, write: String });
  const route = routeOf([], { x: conversion<string>(holder) });
  assert.equal(successOf(renderRoute(route, { query: { x: "a" } })), "/?x=a");
});

await test("a conversion keeps the functions that it was made from", () => {
  const functions = {
    read: (data: string) => ({ success: true, data }) as const,
    write: (value: string) => value,
  };
  const route = routeOf([], { x: conversion(functions) });
  Object.assign(functions, { read: 1, write: () => "changed" });
  assert.equal(successOf(renderRoute(route, { query: { x: "a" } })), "/?x=a");
});
