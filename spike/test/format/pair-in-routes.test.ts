import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import { list, optional } from "../../src/domain/combined-conversions.ts";
import { integer, number, text } from "../../src/format/conversions.ts";
import { pair } from "../../src/format/pair.ts";
import { parseRoute, parseRouteLenient } from "../../src/format/route-parse.ts";
import { renderRoute } from "../../src/format/route-render.ts";
import { failureOf, routeOf, successOf } from "./route-fixtures.ts";

const texts = pair(text, text);
const range = pair(integer, integer);

await test("a pair of any values reads back in a URL", async () => {
  const route = routeOf(["u"], {
    p: pair(pair(text, integer), pair(number, text)),
    l: optional(list(texts)),
  });
  const word = fc.oneof(
    fc.string({ unit: "grapheme" }),
    fc.string({ unit: fc.constantFrom(",", '"', "\n", "\r", "&", "=", "+") }),
  );
  const finite = fc
    .double({ noNaN: true, noDefaultInfinity: true })
    .map(value => value + 0);
  const values = fc.record(
    {
      p: fc.tuple(fc.tuple(word, fc.maxSafeInteger()), fc.tuple(finite, word)),
      l: fc.array(fc.tuple(word, word)),
    },
    { noNullPrototype: true },
  );
  const check = (query: unknown) => {
    const url = successOf(renderRoute(route, { query }));
    assert.deepEqual(successOf(parseRoute(route, url)).query, query);
    const { searchParams } = new URL(url, "https://h.example");
    const params = new URLSearchParams(searchParams).toString();
    const again = successOf(parseRouteLenient(route, "/u?" + params));
    assert.deepEqual(again.query, query);
  };
  await fc.assert(fc.property(values, check));
});

await test("a pair has the same text in a path and in a query", () => {
  const route = routeOf(["r", { name: "x", as: range }], { y: range });
  const url = "/r/1%2C5?y=2%2C6";
  const values = { path: { x: [1, 5] }, query: { y: [2, 6] } };
  assert.equal(successOf(renderRoute(route, values)), url);
  assert.deepEqual(successOf(parseRoute(route, url)), values);
  const other = successOf(parseRouteLenient(route, "/r/1,5?y=2,6"));
  assert.deepEqual({ path: other.path, query: other.query }, values);
});

await test("a path takes a pair of texts that would each be refused", () => {
  const route = routeOf([{ name: "x", as: texts }]);
  for (const x of [
    ["", ""],
    [".", ".."],
    ["..", ""],
  ]) {
    const url = successOf(renderRoute(route, { path: { x } }));
    assert.equal(new URL(url, "https://h.example").pathname, url);
    assert.deepEqual(successOf(parseRoute(route, url)).path, { x });
  }
  const slash = renderRoute(route, { path: { x: ["a/b", ""] } });
  assert.deepEqual(failureOf(slash), {
    _tag: "InvalidPathValue",
    name: "x",
    reason: { _tag: "ForbiddenCharacter", index: 1 },
  });
});
