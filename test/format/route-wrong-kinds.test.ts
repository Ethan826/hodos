import assert from "node:assert/strict";
import { test } from "node:test";
import type { AnyRoute } from "../../src/domain/route.ts";
import {
  checkRoute,
  describeRoute,
  joinRoutes,
} from "../../src/domain/route.ts";
import { list, optional } from "../../src/domain/combined-conversions.ts";
import { conversion } from "../../src/format/conversion.ts";
import { integer, oneOf, text } from "../../src/format/conversions.ts";
import { pair } from "../../src/format/pair.ts";
import { parseRoute, parseRouteLenient } from "../../src/format/route-parse.ts";
import { patternOf } from "../../src/format/route-pattern.ts";
import { renderRoute } from "../../src/format/route-render.ts";
import { untyped } from "./returns.ts";
import { failureOf, routeOf, successOf } from "./route-fixtures.ts";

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

await test("a route passes the check as the same object", () => {
  const checked: AnyRoute = successOf(checkRoute(user));
  assert.equal(checked, user);
});

await test("the route is checked before the text and the values", () => {
  assert.deepEqual(untyped(parseRoute, {}, 7), untyped(parseRoute, {}, "/"));
  assert.deepEqual(untyped(renderRoute, {}, 7), untyped(renderRoute, {}, {}));
});

/** What takes a conversion, called with something else. */
const wraps = (stranger: unknown): ReadonlyArray<unknown> => [
  stranger,
  untyped(list, stranger),
  untyped(optional, stranger),
  untyped(optional, untyped(list, stranger)),
  untyped(list, untyped(optional, stranger)),
  untyped(pair, stranger, integer),
  untyped(pair, integer, stranger),
  untyped(pair, untyped(list, stranger), integer),
];

await test("a value that is no conversion is InvalidConversion", () => {
  const refused = { _tag: "InvalidConversion", name: "x" };
  for (const stranger of [...strangers, user]) {
    for (const as of wraps(stranger)) {
      const inPath = describeRoute([{ name: "x", as }], {});
      assert.deepEqual(failureOf(inPath), refused);
      assert.deepEqual(failureOf(describeRoute([], { x: as })), refused);
    }
  }
});

await test("choices that are no choices are InvalidConversion", () => {
  const refused = { _tag: "InvalidConversion", name: "x" };
  const symbol = Symbol("a");
  for (const choices of [
    ...[[null], [{}], [1n], [symbol], ["a", undefined], [["a"]]],
    ...[[NaN], [Infinity], [1, -Infinity], [true, "true"], ["1", 1], [1, "a"]],
    [],
  ]) {
    const as = untyped(oneOf, ...choices);
    const inPath = describeRoute([{ name: "x", as }], {});
    assert.deepEqual(failureOf(inPath), refused);
    assert.deepEqual(failureOf(describeRoute([], { x: as })), refused);
  }
});

await test("an item of a path that is no name or parameter is refused", () => {
  const refused = { _tag: "InvalidDescription", part: "path" };
  const items = [7, null, [], text, { name: 5, as: text }, { as: text }];
  for (const item of items)
    assert.deepEqual(failureOf(describeRoute(["u", item], {})), refused);
});

await test("a path with a hole or a name of its own is refused", () => {
  const refused = { _tag: "InvalidDescription", part: "path" };
  const paths = [new Array(1), Object.assign(["u"], { extra: "v" })];
  for (const path of paths)
    assert.deepEqual(failureOf(describeRoute(path, {})), refused);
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

await test("a conversion needs both of its functions", () => {
  const read = (data: string) => ({ success: true, data });
  const wrong = [{ read }, { write: String }, { read: 1, write: 2 }, 7, read];
  for (const functions of [...wrong, {}, null, undefined]) {
    const as = untyped(conversion, functions);
    const described = describeRoute([], { x: as });
    const refused = { _tag: "InvalidConversion", name: "x" };
    assert.deepEqual(failureOf(described), refused);
  }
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
