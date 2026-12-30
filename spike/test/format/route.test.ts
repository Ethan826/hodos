import assert from "node:assert/strict";
import { test } from "node:test";
import { isConversion, partsOf } from "../../src/domain/conversion.ts";
import { list, optional } from "../../src/domain/combined-conversions.ts";
import {
  closeRoute,
  describeRoute,
  dropQuery,
  isParameter,
  joinRoutes,
  routeParts,
} from "../../src/domain/route.ts";
import { integer, oneOf, text } from "../../src/format/conversions.ts";
import { untyped } from "./returns.ts";
import {
  closedRouteOf,
  failureOf,
  namesOf,
  routeOf,
  shown,
  withoutIterator,
} from "./route-fixtures.ts";

const param = (name: string, as: unknown) => ({ name, as });

class Description {
  readonly page = text;
}

const refusals: ReadonlyArray<
  readonly [name: string, path: unknown, query: unknown, failure: object]
> = [
  [
    "a path that is a text",
    "u",
    {},
    { _tag: "InvalidDescription", part: "path" },
  ],
  ...[[], null, new Description(), Object.create({ page: text })].map(
    query =>
      [
        "a query that is not a plain object",
        [],
        query,
        { _tag: "InvalidDescription", part: "query" },
      ] as const,
  ),
  [
    "a prototype in place of a name",
    [],
    { __proto__: text },
    { _tag: "InvalidDescription", part: "query" },
  ],
  ...[
    ["", { _tag: "EmptySegment" }],
    ["..", { _tag: "DotSegment", text: ".." }],
    ["a/b", { _tag: "ForbiddenCharacter", index: 1 }],
    ["a\\b", { _tag: "ForbiddenCharacter", index: 1 }],
    ["\ud800", { _tag: "UnpairedSurrogate", index: 0 }],
  ].map(
    ([name, reason]) =>
      [
        "a fixed name that no URL has",
        ["u", name],
        {},
        { _tag: "InvalidFixedName", position: 1, reason },
      ] as const,
  ),
  ...["", "1a", "a-b", "é", "constructor", "valueOf", "__proto__"].map(
    name =>
      [
        "the path name " + JSON.stringify(name),
        ["u", param(name, text)],
        {},
        { _tag: "InvalidParameterName", part: "path", position: 1 },
      ] as const,
  ),
  ...["", "0", "12", "\ud800", "toString", "__defineGetter__"].map(
    name =>
      [
        "the query name " + JSON.stringify(name),
        [],
        { [name]: text },
        { _tag: "InvalidParameterName", part: "query", position: 0 },
      ] as const,
  ),
  [
    "a query parameter called __proto__",
    [],
    { a: text, ["__proto__"]: text },
    { _tag: "InvalidParameterName", part: "query", position: 1 },
  ],
  [
    "a symbol as a name",
    [],
    { [Symbol("a")]: text, a: text },
    { _tag: "InvalidParameterName", part: "query", position: 1 },
  ],
  ...[optional(text), list(text), oneOf("a", "a/b"), oneOf("")].map(
    as =>
      [
        "a conversion that a path cannot have",
        [param("p", as)],
        {},
        { _tag: "MisplacedConversion", name: "p" },
      ] as const,
  ),
  ...[
    untyped(list, list(text)),
    untyped(list, optional(text)),
    untyped(optional, optional(text)),
    untyped(optional, untyped(list, list(text))),
  ].map(
    as =>
      [
        "a conversion that a query cannot have",
        [],
        { q: as },
        { _tag: "MisplacedConversion", name: "q" },
      ] as const,
  ),
  [
    "a name twice in a path",
    [param("a", text), "x", param("a", integer)],
    {},
    { _tag: "RepeatedName", name: "a" },
  ],
];

for (const [name, path, query, failure] of refusals) {
  await test("a route refuses " + name, () => {
    assert.deepEqual(failureOf(describeRoute(path, query)), failure);
  });
}

await test("a route takes names that only look like refused ones", () => {
  const query = { "page-size": text, "tag[]": text, "1a": text, é: text };
  const route = routeOf(["a", param("Constructor", text), "a", ".b"], query);
  assert.deepEqual(namesOf(route), ["a", ":Constructor", "a", ".b"]);
  const names = routeParts(route).query.map(({ name }) => name);
  assert.deepEqual(names, Object.keys(query));
});

await test("one name may be in the path and in the query", () => {
  assert.doesNotThrow(() => routeOf([param("id", text)], { id: text }));
});

await test("a parameter keeps the name first read from its getter", () => {
  let reads = 0;
  const parameter = {
    as: integer,
    get name() {
      reads += 1;
      return reads === 1 ? "id" : "1";
    },
  };
  assert.deepEqual(namesOf(routeOf(["u", parameter])), ["u", ":id"]);
});

await test("a route keeps a copy of its description", () => {
  const path: Array<unknown> = ["u", { ...param("id", text) }];
  const query: Record<string, unknown> = { a: text };
  const route = routeOf(path, query);
  path.push("admin");
  Object.assign(query, { a: 1, b: text });
  assert.deepEqual(
    shown(describeRoute(["u", param("id", text)], { a: text })),
    routeParts(route),
  );
  assert.ok(Object.isFrozen(route));
  assert.ok(Object.isFrozen(routeParts(route).path));
  assert.ok(Object.isFrozen(routeParts(route).query));
});

await test("nothing in a route can be changed", () => {
  const { path, query } = routeParts(
    routeOf(["u", param("id", text)], { a: list(oneOf("x")) }),
  );
  const conversions = query.map(({ conversion }) => conversion);
  const codecs = [
    ...path.filter(isParameter).map(({ codec }) => codec),
    ...conversions.map(({ codec }) => codec),
  ];
  assert.equal(codecs.length, 2);
  const choices = codecs.map(codec => codec.choices);
  const parts = [...path, ...query, ...conversions, ...codecs, ...choices];
  for (const part of parts) assert.ok(Object.isFrozen(part));
});

await test("an invalid conversion has frozen parts and a frozen codec", () => {
  const invalid = untyped(oneOf);
  assert.ok(isConversion(invalid));
  const parts = partsOf(invalid);
  assert.ok(Object.isFrozen(parts));
  assert.ok(Object.isFrozen(parts.codec));
  assert.ok(Object.isFrozen(parts.codec.choices));
});

await test("a path is read by index, whatever its iterator is", () => {
  const path = withoutIterator(["u", param("id", text)]);
  assert.doesNotThrow(() => describeRoute(path, {}));
  assert.deepEqual(namesOf(routeOf(path)), ["u", ":id"]);
});

await test("a slash is added once, and never to the root", () => {
  assert.equal(routeParts(closedRouteOf(["u"])).hasTrailingSlash, true);
  assert.deepEqual(
    routeParts(closeRoute(closedRouteOf(["u"]))),
    routeParts(closedRouteOf(["u"])),
  );
  assert.equal(routeParts(closedRouteOf([])).hasTrailingSlash, false);
});

await test("a route without its query keeps the rest", () => {
  const route = dropQuery(closedRouteOf(["u"], { a: text }));
  assert.deepEqual(routeParts(route), routeParts(closedRouteOf(["u"])));
});

await test("routes do not join after a slash, or with a shared name", () => {
  const user = routeOf([param("id", text)], { q: text });
  const joined = (first = user, second = user) =>
    failureOf(joinRoutes(first, second));
  assert.deepEqual(joined(closeRoute(user)), { _tag: "EndsWithSlash" });
  assert.deepEqual(joined(), { _tag: "RepeatedName", name: "id" });
  assert.deepEqual(joined(user, routeOf([], { q: integer })), {
    _tag: "RepeatedName",
    name: "q",
  });
});
