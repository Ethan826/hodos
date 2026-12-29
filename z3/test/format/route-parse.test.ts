import assert from "node:assert/strict";
import { test } from "node:test";
import { list, optional } from "../../src/domain/combined-conversions.ts";
import { conversion } from "../../src/format/conversion.ts";
import { integer, text } from "../../src/format/conversions.ts";
import { parseRoute, parseRouteLenient } from "../../src/format/route-parse.ts";
import {
  closedRouteOf,
  failureOf,
  routeOf,
  successOf,
} from "./route-fixtures.ts";

const user = routeOf(["u", { name: "id", as: integer }], {
  q: optional(text),
  tag: optional(list(text)),
  page: optional(integer),
});
const other = { _tag: "OtherSpelling" };
const unknown = { _tag: "UnknownParameter" };
const inQuery = (failure: object) => ({
  _tag: "InvalidQuery",
  failures: [failure],
});

/** What only the lenient reader accepts, and why the exact one refuses it. */
const spellings: ReadonlyArray<
  readonly [url: string, query: object, failure: object]
> = [
  ["/u/7?page=1&q=a", { q: "a", page: 1 }, other],
  ["/u/7?q=%61", { q: "a" }, other],
  ["/u/7?q=%c3%a9", { q: "é" }, other],
  ["/u/7?q=é;", { q: "é;" }, other],
  ["/u/7?&&q=a&", { q: "a" }, other],
  ["/u/7?", {}, other],
  ["/u/7?q=a+b", { q: "a b" }, other],
  ["/u/7?q", { q: "" }, other],
  ["/u/7?q=a=b?c", { q: "a=b?c" }, other],
  ["/u/7?tag", { tag: [] }, other],
  ["/%75/7", {}, other],
  ["/u/7?x=1&q=a", { q: "a" }, unknown],
];

await test("the lenient reader takes other spellings of the same", () => {
  for (const [url, query, failure] of spellings) {
    const reading = successOf(parseRouteLenient(user, url));
    assert.deepEqual(reading.path, { id: 7 });
    assert.deepEqual(reading.query, query, url);
    assert.deepEqual(failureOf(parseRoute(user, url)), failure, url);
  }
});

const noMatch = (problem: string, ...position: ReadonlyArray<number>) => ({
  _tag: "NoMatch",
  problem,
  ...Object.fromEntries(position.map(place => ["position", place])),
});

/** What both readers refuse, in the order in which faults are looked for. */
const refusals: ReadonlyArray<readonly [url: unknown, failure: object]> = [
  [undefined, { _tag: "NotText" }],
  [["/u/7"], { _tag: "NotText" }],
  ["/u/7\t#", { _tag: "Fragment", index: 5 }],
  ["//u/7\t", { _tag: "ControlCharacter", index: 5 }],
  ["/u/7\u007f", { _tag: "ControlCharacter", index: 4 }],
  ["//h/u/7", { _tag: "InvalidPath", reason: { _tag: "InvalidRoot" } }],
  [
    "u/7",
    { _tag: "InvalidPath", reason: { _tag: "WrongAnchor", expected: "abs" } },
  ],
  [
    "/v/%zz",
    { _tag: "InvalidPath", reason: { _tag: "InvalidEncoding", position: 1 } },
  ],
  ["/v/x?a=%zz", noMatch("otherName", 0)],
  ["/U/7", noMatch("otherName", 0)],
  ["/u/7/", noMatch("trailingSlash")],
  ["/u", noMatch("tooShort", 1)],
  ["/u/7/a", noMatch("tooLong", 2)],
  [
    "/u/x?a=%zz",
    { _tag: "InvalidPathValue", name: "id", expected: "a whole number" },
  ],
  ["/u/7?page=x&a=%zz", { _tag: "InvalidEncoding", index: 14 }],
  ["/u/7?a=%C3%A9%ff", { _tag: "InvalidEncoding", index: 13 }],
  ["/u/7?a=\ud800", { _tag: "InvalidEncoding", index: 7 }],
  ["/u/7?a=😀%C3%A9%zz", { _tag: "InvalidEncoding", index: 15 }],
  [
    "/u/7?x=1&page=042",
    inQuery({ _tag: "InvalidValue", name: "page", expected: "a whole number" }),
  ],
  ["/u/7?q=a&q=a", inQuery({ _tag: "RepeatedParameter", name: "q" })],
  ["/u/7?tag=a&tag=", inQuery({ _tag: "EmptyItem", name: "tag", position: 1 })],
  ["/u/7?tag=&tag=", inQuery({ _tag: "EmptyItem", name: "tag", position: 0 })],
  [
    "/u/7?page=",
    inQuery({ _tag: "InvalidValue", name: "page", expected: "a whole number" }),
  ],
];

await test("both readers refuse a URL for the first fault in it", () => {
  const check = () => {
    for (const [url, failure] of refusals) {
      for (const read of [parseRoute, parseRouteLenient]) {
        const result: unknown = Reflect.apply(read, undefined, [user, url]);
        assert.deepEqual(result, { _tag: "Failure", failure }, String(url));
      }
    }
  };
  assert.doesNotThrow(check);
});

await test("every fault of a query is reported, in the route's order", () => {
  const route = routeOf([], { a: integer, b: integer, c: optional(integer) });
  assert.deepEqual(failureOf(parseRoute(route, "/?c=1&c=2&a=x")), {
    _tag: "InvalidQuery",
    failures: [
      { _tag: "InvalidValue", name: "a", expected: "a whole number" },
      { _tag: "MissingParameter", name: "b" },
      { _tag: "RepeatedParameter", name: "c" },
    ],
  });
});

await test("a list has one fault, the first, with its position", () => {
  const route = routeOf([], { t: list(integer) });
  const invalid = { name: "t", position: 1, expected: "a whole number" };
  assert.deepEqual(
    failureOf(parseRoute(route, "/?t=1&other=x&t=x&t=&t=y")),
    inQuery({ _tag: "InvalidValue", ...invalid }),
  );
  assert.deepEqual(
    failureOf(parseRoute(route, "/?t=&t=x&t=")),
    inQuery({ _tag: "EmptyItem", name: "t", position: 0 }),
  );
});

/** A form with no box ticked sends no name for the group of boxes. */
await test("the lenient reader takes an absent required list as empty", () => {
  const route = routeOf(["u"], { tag: list(text) });
  const { query, unknown } = successOf(parseRouteLenient(route, "/u"));
  assert.deepEqual({ query, unknown }, { query: { tag: [] }, unknown: [] });
  assert.deepEqual(failureOf(parseRoute(route, "/u")), {
    _tag: "OtherSpelling",
  });
});

await test("the order of a list and of unknown parameters is kept", () => {
  const url = "/u/7?b=1&tag=2&a=2&tag=1&b=3&__proto__=x&tag=3";
  const { query, unknown: others } = successOf(parseRouteLenient(user, url));
  assert.deepEqual(query, { tag: ["2", "1", "3"] });
  assert.deepEqual(others, [
    ["b", "1"],
    ["a", "2"],
    ["b", "3"],
    ["__proto__", "x"],
  ]);
});

await test("an absent value has no key", () => {
  const { path, query } = successOf(parseRoute(user, "/u/7"));
  assert.deepEqual(Object.keys(path), ["id"]);
  assert.deepEqual(Object.keys(query), []);
});

await test("the slash at the end must be that of the route", () => {
  const closed = closedRouteOf(["u"]);
  assert.deepEqual(successOf(parseRoute(closed, "/u/")).query, {});
  assert.deepEqual(
    failureOf(parseRoute(closed, "/u")),
    noMatch("trailingSlash"),
  );
  assert.deepEqual(successOf(parseRoute(routeOf([]), "/")).path, {});
});

await test("a text that a lossy conversion writes otherwise is refused", () => {
  const cents = conversion<number>({
    read: written => ({ success: true, data: Number(written) }),
    write: value => value.toFixed(2),
  });
  const never = conversion<string>({
    read: data => ({ success: true, data }),
    write: value => (value === "no" ? "\ud800" : value),
  });
  const route = routeOf([], { x: cents });
  assert.deepEqual(successOf(parseRoute(route, "/?x=1.25")).query, { x: 1.25 });
  assert.deepEqual(failureOf(parseRoute(route, "/?x=1.005")), other);
  assert.deepEqual(
    failureOf(parseRoute(routeOf([], { x: never }), "/?x=no")),
    other,
  );
});

await test("a URL with two mismatches has the failure that comes first", () => {
  const reports = routeOf(["users", { name: "id", as: integer }, "reports"]);
  const rows = [
    ["/user/7", noMatch("otherName", 0)],
    ["/user/7/reports/x/", noMatch("otherName", 0)],
    ["/users/x/report", noMatch("otherName", 2)],
    ["/users/x/", noMatch("tooShort", 2)],
    ["/users/x/reports/a/", noMatch("tooLong", 3)],
    ["/users/x/reports/", noMatch("trailingSlash")],
  ] as const;
  for (const [url, failure] of rows) {
    for (const read of [parseRoute, parseRouteLenient])
      assert.deepEqual(failureOf(read(reports, url)), failure, url);
  }
});

await test("no conversion runs for a URL of another route", () => {
  let calls = 0;
  const counted = conversion<string>({
    read: data => {
      calls += 1;
      return { success: true, data };
    },
    write: value => value,
  });
  const route = routeOf(["u", { name: "id", as: counted }, "edit"]);
  const rows: ReadonlyArray<readonly [url: string, failure: object]> = [
    ["/v/7/edit", noMatch("otherName", 0)],
    ["/u/7", noMatch("tooShort", 2)],
    ["/u/7/edit/a", noMatch("tooLong", 3)],
    ["/u/7/edit/", noMatch("trailingSlash")],
  ];
  for (const [url, failure] of rows) {
    for (const read of [parseRoute, parseRouteLenient])
      assert.deepEqual([failureOf(read(route, url)), calls], [failure, 0], url);
  }
  successOf(parseRouteLenient(route, "/u/7/edit"));
  assert.equal(calls, 1);
});
