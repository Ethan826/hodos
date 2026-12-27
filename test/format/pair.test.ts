import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import type { AnyConversion } from "../../src/domain/conversion.ts";
import { list, optional } from "../../src/domain/combined-conversions.ts";
import { describeRoute } from "../../src/domain/route.ts";
import { integer, number, oneOf, text } from "../../src/format/conversions.ts";
import { pair } from "../../src/format/pair.ts";
import { parseRoute, parseRouteLenient } from "../../src/format/route-parse.ts";
import { renderRoute } from "../../src/format/route-render.ts";
import {
  failureOf,
  read,
  routeOf,
  successOf,
  write,
} from "./route-fixtures.ts";

const texts = pair(text, text);
const range = pair(integer, integer);
const nested = pair(range, text);

/** Each pair with its one spelling, quoted as a line of a CSV file is. */
const spellings: ReadonlyArray<
  readonly [as: AnyConversion, written: string, value: unknown]
> = [
  [range, "1,5", [1, 5]],
  [range, "-1,0", [-1, 0]],
  [texts, ",", ["", ""]],
  [texts, "a,", ["a", ""]],
  [texts, " a, b ", [" a", " b "]],
  [texts, '"a,b",c', ["a,b", "c"]],
  [texts, 'a,"b,c"', ["a", "b,c"]],
  [texts, '"say ""hi""",x', ['say "hi"', "x"]],
  [texts, '"""",""""', ['"', '"']],
  [texts, '"a\nb","\r"', ["a\nb", "\r"]],
  [nested, '"1,5",é', [[1, 5], "é"]],
  [pair(text, nested), 'a,"""1,5"",b"', ["a", [[1, 5], "b"]]],
];

await test("a pair reads and writes one spelling", () => {
  for (const [as, written, value] of spellings) {
    assert.deepEqual(successOf(read(as, written)), value, written);
    assert.equal(successOf(write(as, value)), written);
  }
});

const aPair = "two values with a comma between them";
const refusedTexts: ReadonlyArray<
  readonly [as: AnyConversion, expected: string, ...ReadonlyArray<string>]
> = [
  [texts, aPair, "", "a", "a,b,c", '"a",b', 'a,"b"', '"a,b', '"a,b"', '","'],
  [texts, aPair, 'a"b,c', 'a,b"c', '"a,b"x,c', 'a,"b,c"x', "a\n,b", '"a"b",c'],
  [range, "a whole number", "1,x", "x,1", "01,5", "1, 5", ",1", "1,"],
  [nested, aPair, "1,5", '"1",a'],
];

await test("another spelling of a pair is refused", () => {
  for (const [as, expected, ...others] of refusedTexts)
    for (const other of others)
      assert.equal(failureOf(read(as, other)), expected, other);
});

await test("a value that is not a pair of the right values is refused", () => {
  const holed = [1, 2];
  Reflect.deleteProperty(holed, 0);
  const shapes = [null, undefined, 7, "1,5", {}, [], [1], [1, 2, 3], holed];
  const named = Object.assign([1, 2], { extra: 3 });
  for (const value of [...shapes, new Set([1, 2]), named])
    assert.equal(failureOf(write(range, value)), "a pair of values");
  for (const value of [
    [1.5, 1],
    [1, "2"],
    [undefined, 1],
  ])
    assert.equal(failureOf(write(range, value)), "a whole number");
  assert.equal(typeof failureOf(write(texts, ["\ud800", ""])), "string");
});

/** Every text of at most `length` of these characters. */
const textsOf = (length: number): ReadonlyArray<string> => {
  const all = [""];
  let longest = [""];
  for (let count = 0; count < length; count += 1) {
    longest = longest.flatMap(begun =>
      ["a", ",", '"', "\n"].map(next => begun + next),
    );
    all.push(...longest);
  }
  return all;
};

/** Writes one field of a CSV file, by a rule that shares no code. */
const csvField = (field: string) =>
  /[,"\r\n]/u.test(field) ? `"${field.split('"').join('""')}"` : field;

/** Writes two fields as one line of a CSV file. */
const csvOf = (fields: readonly [string, string]) =>
  fields.map(csvField).join(",");

await test("two different pairs of texts never write one text", () => {
  const fields = textsOf(3);
  const written = new Map<string, readonly [string, string]>();
  for (const first of fields)
    for (const second of fields) {
      const value = [first, second] as const;
      const line = successOf(write(texts, value));
      assert.equal(line, csvOf(value));
      assert.equal(written.has(line), false, line);
      written.set(line, value);
      assert.deepEqual(successOf(read(texts, line)), value);
    }
  // A text of 5 characters belongs to a pair whose fields have at most 4.
  const short = textsOf(4);
  const lines = new Set(short.flatMap(a => short.map(b => csvOf([a, b]))));
  for (const line of textsOf(5))
    assert.equal("success" in read(texts, line), lines.has(line), line);
});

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

await test("a pair takes two required single conversions", () => {
  const made = (first: unknown, second: unknown): unknown =>
    Reflect.apply(pair, undefined, [first, second]);
  const misplaced = { _tag: "MisplacedConversion", name: "x" };
  for (const as of [
    made(list(text), text),
    made(text, list(text)),
    made(optional(text), text),
    made(text, made(optional(text), text)),
  ]) {
    const inPath = describeRoute([{ name: "x", as }], {});
    assert.deepEqual(failureOf(inPath), misplaced);
    assert.deepEqual(failureOf(describeRoute([], { x: as })), misplaced);
  }
});

await test("a choice in a pair is checked for a path when described", () => {
  const misplaced = { _tag: "MisplacedConversion", name: "x" };
  const inPath = (as: AnyConversion) => describeRoute([{ name: "x", as }], {});
  for (const as of [
    pair(oneOf("a", "b/c"), text),
    pair(text, oneOf("b/c")),
    pair(integer, pair(oneOf("b/c"), text)),
  ]) {
    assert.deepEqual(failureOf(inPath(as)), misplaced);
    assert.ok("success" in describeRoute([], { x: as }));
  }
  assert.ok("success" in inPath(pair(oneOf("", ".."), oneOf('a,"b"'))));
});
