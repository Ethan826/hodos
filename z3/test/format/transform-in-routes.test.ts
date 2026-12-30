import assert from "node:assert/strict";
import { test } from "node:test";
import type { AnyConversion } from "../../src/domain/conversion.ts";
import { list, optional } from "../../src/domain/combined-conversions.ts";
import { pipe } from "../../src/domain/flow.ts";
import { transform } from "../../src/format/conversion.ts";
import {
  boolean,
  instant,
  integer,
  number,
  oneOf,
  text,
} from "../../src/format/conversions.ts";
import { pair } from "../../src/format/pair.ts";
import { parseRoute, parseRouteLenient } from "../../src/format/route-parse.ts";
import { renderRoute } from "../../src/format/route-render.ts";
import { untyped } from "./returns.ts";
import { failureOf, routeOf, successOf, write } from "./route-fixtures.ts";

/** A user in the program, made from a positive whole number. */
interface UserId {
  readonly userId: number;
}
const positive = "a positive whole number";
const userId = pipe(
  integer,
  transform({
    read: (id: number) =>
      id > 0
        ? { success: true, data: { userId: id } }
        : { success: false, error: positive },
    write: (user: UserId) => user.userId,
  }),
);

await test("a wrapped conversion works in every place of a route", () => {
  const route = routeOf(["u", { name: "id", as: userId }], {
    by: userId,
    also: list(userId),
    last: optional(userId),
    span: pair(userId, text),
    all: optional(list(pair(userId, userId))),
  });
  const [one, two] = [{ userId: 1 }, { userId: 2 }];
  const values = {
    path: { id: one },
    query: {
      by: two,
      also: [one, two],
      last: one,
      span: [two, "a,b"],
      all: [[one, two]],
    },
  };
  const url = "/u/1?by=2&also=1&also=2&last=1&span=2%2C%22a%2Cb%22&all=1%2C2";
  assert.equal(successOf(renderRoute(route, values)), url);
  assert.deepEqual(successOf(parseRoute(route, url)), values);
  assert.deepEqual(failureOf(parseRoute(route, "/u/0?by=2")), {
    _tag: "InvalidPathValue",
    name: "id",
    expected: positive,
  });
  const lenient = parseRouteLenient(route, "/u/1?by=2&also=1&also=-1&span=1,");
  assert.deepEqual(failureOf(lenient), {
    _tag: "InvalidQuery",
    failures: [
      { _tag: "InvalidValue", name: "also", position: 1, expected: positive },
    ],
  });
});

await test("a wrapper that does not undo itself is found or refused", () => {
  const size = pipe(
    integer,
    transform({
      read: (value: number) => ({ success: true, data: Math.abs(value) }),
      write: (value: number) => value,
    }),
  );
  const route = routeOf([], { x: size });
  const lenient = successOf(parseRouteLenient(route, "/?x=-7"));
  assert.deepEqual(lenient.query, { x: 7 });
  assert.deepEqual(failureOf(parseRoute(route, "/?x=-7")), {
    _tag: "OtherSpelling",
  });
  assert.equal(
    failureOf(write(size, -7)),
    "a value that reads back as it was written",
  );
});

await test("every built-in conversion can be wrapped", () => {
  const boxed = transform({
    read: (inside: unknown) => ({ success: true, data: { inside } }),
    write: (box: { readonly inside: unknown }) => box.inside,
  });
  const rows: ReadonlyArray<readonly [as: AnyConversion, value: unknown]> = [
    [text, "a/b"],
    [integer, -3],
    [number, 1e21],
    [boolean, false],
    [instant, new Date(0)],
    [oneOf("a", "b"), "b"],
    [oneOf(10, 25), 25],
    [pair(text, integer), [",", 1]],
    [userId, { userId: 1 }],
  ];
  for (const [as, value] of rows) {
    const made = untyped(boxed, as);
    const route = routeOf([], { x: made });
    const query = { x: { inside: value } };
    const url = successOf(renderRoute(route, { query }));
    assert.deepEqual(successOf(parseRoute(route, url)).query, query);
    const plain = routeOf([], { x: as });
    assert.equal(url, successOf(renderRoute(plain, { query: { x: value } })));
  }
});

await test("what a wrapper returns is checked as for a conversion", () => {
  for (const returned of [
    undefined,
    null,
    7,
    {},
    { success: "yes", data: 1 },
  ]) {
    const as = untyped(
      untyped(transform, { read: () => returned, write: () => 1 }) ?? {},
      integer,
    );
    assert.deepEqual(
      failureOf(parseRouteLenient(routeOf([], { x: as }), "/?x=1")),
      {
        _tag: "InvalidQuery",
        failures: [
          { _tag: "InvalidValue", name: "x", expected: "another value" },
        ],
      },
    );
  }
});
