import assert from "node:assert/strict";
import { test } from "node:test";
import { list, optional } from "../../src/domain/combined-conversions.ts";
import { conversion } from "../../src/format/conversion.ts";
import { boolean, integer, text } from "../../src/format/conversions.ts";
import { patternOf } from "../../src/format/route-pattern.ts";
import { renderRoute } from "../../src/format/route-render.ts";
import {
  closedRouteOf,
  failureOf,
  routeOf,
  successOf,
  withoutIterator,
} from "./route-fixtures.ts";

/** An object with no prototype. */
const bare = { __proto__: null, page: 2 };
/** An object with a name that a loop over its names would miss. */
const hidden: unknown = Object.defineProperty({}, "x", { value: 1 });
const prototypeFreeList: unknown = Object.setPrototypeOf([], null);
/** An object that inherits its values. */
const heirOf = (values: object): unknown => Object.create(values);

const user = { name: "user_id", as: integer };
const reports = routeOf(["users", user, "reports"], {
  page: optional(integer),
  tag: optional(list(text)),
});
const search = routeOf(["s"], { page: optional(integer) });
const named = routeOf(["u", { name: "p", as: text }]);

const written: ReadonlyArray<
  readonly [route: typeof reports, values: unknown, url: string]
> = [
  [
    reports,
    { path: { user_id: 7 }, query: { page: 2, tag: ["a", "b"] } },
    "/users/7/reports?page=2&tag=a&tag=b",
  ],
  [reports, { path: { user_id: 7 } }, "/users/7/reports"],
  [
    reports,
    { path: { user_id: 7 }, query: { tag: [], page: undefined } },
    "/users/7/reports?tag=",
  ],
  [routeOf([]), {}, "/"],
  [closedRouteOf([]), {}, "/"],
  [routeOf([], { q: text }), { query: { q: "" } }, "/?q="],
  [closedRouteOf(["u"], { q: text }), { query: { q: "a" } }, "/u/?q=a"],
  [
    routeOf(["a b"], { "tag[]": text }),
    { query: { "tag[]": "a b+c'()*!~é&=" } },
    "/a%20b?tag%5B%5D=a%20b%2Bc%27%28%29%2A%21~%C3%A9%26%3D",
  ],
  [named, { path: { p: "it's (a)*" } }, "/u/it's%20(a)*"],
  [search, { query: bare }, "/s?page=2"],
];

await test("a route is written in one spelling", () => {
  for (const [route, values, url] of written) {
    assert.equal(successOf(renderRoute(route, values)), url);
  }
});

await test("a URL keeps the written text, and the server stays", () => {
  for (const [, , url] of written) {
    const { host, pathname, search: query } = new URL(url, "https://h.example");
    assert.equal(host, "h.example");
    assert.equal(pathname + query, url);
  }
});

class Values {
  readonly #page = 2;
  get page() {
    return this.#page;
  }
}
const undeclared = (position: number) => ({
  _tag: "UndeclaredValue",
  part: "query",
  position,
});
const invalid = (part: string) => ({ _tag: "InvalidValues", part });

await test("the undeclared position uses the order of own keys", () => {
  const hiddenName = Symbol("hidden");
  const values = { page: 1, [hiddenName]: 2 };
  const query = new Proxy(values, { ownKeys: () => [hiddenName, "page"] });
  assert.deepEqual(failureOf(renderRoute(search, { query })), undeclared(0));
});

const refusals: ReadonlyArray<
  readonly [name: string, values: unknown, failure: object]
> = [
  ["null", null, invalid("values")],
  ["a list", [], invalid("values")],
  ["another key", { quary: {} }, invalid("values")],
  ["a path of null", { path: null }, invalid("path")],
  ["a list of values", { query: [] }, invalid("query")],
  ["a list with no prototype", { query: prototypeFreeList }, invalid("query")],
  ["an instance of a class", { query: new Values() }, invalid("query")],
  ["inherited", { query: heirOf({ page: 2 }) }, invalid("query")],
  ["inherited from a bare object", { query: heirOf(bare) }, invalid("query")],
  ["a misspelled name", { query: { page: 1, pgae: 2 } }, undeclared(1)],
  ["a symbol", { query: { [Symbol("a")]: 1 } }, undeclared(0)],
  ["a hidden name", { query: hidden }, undeclared(0)],
];

for (const [name, values, failure] of refusals) {
  await test("values that would be lost are refused: " + name, () => {
    assert.deepEqual(failureOf(renderRoute(search, values)), failure);
  });
}

await test("both value shapes are checked before a conversion runs", () => {
  let calls = 0;
  const counted = conversion<string>({
    read: data => ({ success: true, data }),
    write: value => {
      calls += 1;
      return value;
    },
  });
  const route = routeOf(["u", { name: "id", as: counted }]);
  const path = { id: "/" };
  assert.deepEqual(
    [renderRoute(route, { path, query: [] }), calls],
    [{ _tag: "Failure", failure: invalid("query") }, 0],
  );
});

await test("a path value must be a URL name", () => {
  const refused = (values: unknown) => failureOf(renderRoute(named, values));
  const failure = { _tag: "InvalidPathValue", name: "p" };
  for (const [p, reason] of [
    ["", { _tag: "EmptySegment" }],
    ["..", { _tag: "DotSegment", text: ".." }],
    ["a/b", { _tag: "ForbiddenCharacter", index: 1 }],
    ["a\n", { _tag: "ForbiddenCharacter", index: 1 }],
  ] as const) {
    assert.deepEqual(refused({ path: { p } }), { ...failure, reason });
  }
  assert.deepEqual(refused({}), { ...failure, expected: "a value" });
  assert.deepEqual(refused({ path: { p: 1 } }), {
    ...failure,
    expected: "a text",
  });
});

await test("every fault of a query is reported, in the route's order", () => {
  const route = routeOf([], {
    a: integer,
    b: boolean,
    c: list(text),
    d: list(integer),
    e: optional(integer),
    f: integer,
  });
  const query = { a: 1.5, c: ["x", ""], d: 7, e: null, f: 1 };
  assert.deepEqual(failureOf(renderRoute(route, { query })), {
    _tag: "InvalidQuery",
    failures: [
      { _tag: "UnwritableValue", name: "a", expected: "a whole number" },
      { _tag: "MissingValue", name: "b" },
      { _tag: "EmptyItem", name: "c", position: 1 },
      { _tag: "UnwritableValue", name: "d", expected: "a list" },
      { _tag: "UnwritableValue", name: "e", expected: "a whole number" },
    ],
  });
});

await test("a list has one fault, the first, with its position", () => {
  const route = routeOf([], { t: list(text) });
  const failuresOf = (t: unknown) =>
    failureOf(renderRoute(route, { query: { t } }));
  const empty = { _tag: "EmptyItem", name: "t", position: 1 };
  const unwritable = {
    _tag: "UnwritableValue",
    name: "t",
    position: 1,
    expected: "a text",
  };
  assert.deepEqual(failuresOf(["a", 1, "", 2]), {
    _tag: "InvalidQuery",
    failures: [unwritable],
  });
  assert.deepEqual(failuresOf(["a", "", 1]), {
    _tag: "InvalidQuery",
    failures: [empty],
  });
});

await test("a list is read by index, whatever its iterator is", () => {
  const route = routeOf([], { t: list(text) });
  const query = { t: withoutIterator(["a", "b"]) };
  assert.doesNotThrow(() => renderRoute(route, { query }));
  assert.equal(successOf(renderRoute(route, { query })), "/?t=a&t=b");
});

await test("a list with a hole or a name of its own is refused", () => {
  const route = routeOf([], { t: list(text) });
  const holed = ["a", "b"];
  Reflect.deleteProperty(holed, 0);
  const named = Object.assign(["a"], { extra: "lost" });
  for (const t of [holed, named])
    assert.deepEqual(failureOf(renderRoute(route, { query: { t } })), {
      _tag: "InvalidQuery",
      failures: [{ _tag: "UnwritableValue", name: "t", expected: "a list" }],
    });
});

await test("a value read from a getter is the value that gets written", () => {
  let reads = 0;
  const query = {
    get page() {
      reads += 1;
      return reads === 1 ? 2 : undefined;
    },
  };
  assert.deepEqual(renderRoute(search, { query }), {
    _tag: "Success",
    success: "/s?page=2",
  });
});

await test("a values object from a getter is read once", () => {
  let reads = 0;
  const values = {
    get query() {
      reads += 1;
      return reads === 1 ? { page: 2 } : null;
    },
  };
  assert.deepEqual(renderRoute(search, values), {
    _tag: "Success",
    success: "/s?page=2",
  });
});

await test("a list writes the item its getter gave before shrinking it", () => {
  const route = routeOf([], { t: list(text) });
  const t = ["a"];
  Object.defineProperty(t, 0, {
    get: () => {
      t.length = 0;
      return "a";
    },
  });
  assert.deepEqual(renderRoute(route, { query: { t } }), {
    _tag: "Success",
    success: "/?t=a",
  });
});

await test("a pattern names each parameter for a router", () => {
  const patterns = [
    [reports, "/users/:user_id/reports"],
    [closedRouteOf(["a.b", user]), "/a.b/:user_id/"],
    [routeOf([]), "/"],
  ] as const;
  for (const [route, pattern] of patterns) {
    assert.equal(successOf(patternOf(route)), pattern);
  }
  for (const name of ["a:b", "*", "(x)", "{y}", "a b", "é", "a+", "a?"]) {
    assert.deepEqual(failureOf(patternOf(routeOf([name]))), {
      _tag: "NoCommonPattern",
    });
  }
});

await test("a list that is refused as a whole has no item read", () => {
  const route = routeOf([], { t: list(text) });
  let reads = 0;
  const first = {
    enumerable: true,
    get: () => {
      reads += 1;
      return "a";
    },
  };
  const holed = Object.defineProperty(new Array(2), 0, first);
  const named = Object.assign(Object.defineProperty([], 0, first), { x: "b" });
  for (const t of [holed, named]) {
    const refused = failureOf(renderRoute(route, { query: { t } }));
    assert.deepEqual(refused, {
      _tag: "InvalidQuery",
      failures: [{ _tag: "UnwritableValue", name: "t", expected: "a list" }],
    });
  }
  assert.equal(reads, 0);
});
