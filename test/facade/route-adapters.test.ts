import assert from "node:assert/strict";
import { test } from "node:test";
import { Result } from "effect";
import * as fc from "fast-check";
import { isLeft } from "fp-ts/lib/Either.js";
import { err } from "neverthrow";
import * as forEffect from "../../src/facade/effect/routes/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/routes/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/routes/index.ts";
import * as main from "../../src/facade/routes/index.ts";
import {
  agreeOn,
  pairs,
  readers,
  retagged,
  writers,
} from "./route-adapter-results.ts";
import { odd } from "./route-odd-values.ts";

const { conversion, instant, integer, list, oneOf, optional } = main;
const { param, route, text, withTrailingSlash } = main;

const user = route(["users", param("id", integer), "edit"], {
  tag: optional(list(text)),
  q: text,
  at: optional(instant),
});
const page = route([param("name", text)], { on: list(integer) });
const closed = withTrailingSlash(route(["é", param("size", oneOf(10, 25))]));
const root = route([]);

const urls: ReadonlyArray<readonly [described: object, url: unknown]> = [
  [user, "/users/7/edit?q="],
  [user, "/users/7/edit?tag=a&tag=b&q=x%20y&at=1970-01-01T00%3A00%3A00.000Z"],
  [user, "/users/7/edit?q=a+b&utm=1"],
  [user, "/users/7/edit?tag=&tag=a&q=1&q=2&at=x"],
  [user, "/users/7/edit"],
  [user, "/users/7/edit?q=%ff"],
  [user, "/users/7/edit?q=a#b"],
  [user, "/users/7/edit?q=a\n"],
  [user, "/users/x/edit?q="],
  [user, "/users/7/view?q="],
  [user, "/users/7"],
  [user, "/users/7/edit/x"],
  [user, "/users/7/edit/"],
  [user, "/users/7/%2e%2e"],
  [user, "/users/%2F/edit"],
  [user, "/users/%zz/edit"],
  [user, "users/7/edit"],
  [user, ""],
  [user, 7],
  [structuredClone(user), "/users/7/edit"],
  [page, "/a?on=1&on=x"],
  [page, "/a"],
  [closed, "/%C3%A9/25/"],
  [closed, "/%C3%A9/25"],
  [closed, "/%C3%A9/7/"],
  [root, "/"],
  [root, "/a"],
];

const values: ReadonlyArray<readonly [described: object, values: unknown]> = [
  [user, { path: { id: 7 }, query: { q: "a b", tag: ["x", "&"] } }],
  [user, { path: { id: 7 }, query: { q: "", at: new Date(0) } }],
  [user, { path: { id: 7 }, query: { tag: [""], at: new Date(NaN) } }],
  [user, { path: { id: 7 }, query: { tag: ["a", 7], q: "a" } }],
  [user, { path: { id: "7" }, query: { q: "" } }],
  [user, { path: { id: 7 }, query: { q: "", other: 1 } }],
  [user, { path: { id: 7 }, query: 7 }],
  [user, { path: [], query: { q: "" } }],
  [user, { other: 7 }],
  [user, 7],
  [structuredClone(user), {}],
  [page, { path: { name: ".." }, query: { on: [] } }],
  [page, { path: { name: "a/b" }, query: { on: [1, 2] } }],
  [page, { path: { name: "a" }, query: { on: [1, 2] } }],
  [closed, { path: { size: 25 } }],
  [closed, { path: { size: 11 } }],
  [root, {}],
];

/** The codes of the failures that a list of calls gave, the inner ones too. */
const codesIn = (answers: ReadonlyArray<object>) => {
  const found = JSON.stringify(answers).matchAll(/"code":"(\w+)"/gu);
  return [...new Set([...found].map(([, code]) => code))].sort();
};

await test("the adapters read as the main entry does, on every code", () => {
  const answers = readers.flatMap(names =>
    urls.map(([described, url]) => agreeOn(names, described, url)),
  );
  assert.deepEqual(codesIn(answers), [
    "ControlCharacter",
    "DotSegment",
    "EmptyItem",
    "ForbiddenCharacter",
    "Fragment",
    "InvalidEncoding",
    "InvalidName",
    "InvalidPath",
    "InvalidPathValue",
    "InvalidQuery",
    "InvalidValue",
    "MissingParameter",
    "NoMatch",
    "NotARoute",
    "NotText",
    "OtherSpelling",
    "RepeatedParameter",
    "UnknownParameter",
    "WrongAnchor",
  ]);
  assert.ok(answers.filter(answer => "data" in answer).length > 7);
});

await test("the adapters write as the main entry does, on every code", () => {
  const answers = writers.flatMap(names =>
    values.map(([described, input]) => agreeOn(names, described, input)),
  );
  assert.deepEqual(codesIn(answers), [
    "DotSegment",
    "EmptyItem",
    "ForbiddenCharacter",
    "InvalidPathValue",
    "InvalidQuery",
    "InvalidValues",
    "MissingValue",
    "NotARoute",
    "UndeclaredValue",
    "UnwritableValue",
  ]);
  assert.ok(answers.filter(answer => "data" in answer).length > 7);
});

const whole = fc.string({ unit: "grapheme" });
const item = fc.string({ unit: "grapheme", minLength: 1 });
const built = fc.record({
  path: fc.record({ id: fc.maxSafeInteger() }),
  query: fc.record(
    { q: whole, tag: fc.array(item), at: fc.date({ noInvalidDate: true }) },
    { requiredKeys: ["q"] },
  ),
});
/** Copies fast-check's record with the prototype of a plain object. */
const plain = (input: unknown): unknown => structuredClone(input);

await test("every entry writes and reads built values alike", async () => {
  await fc.assert(
    fc.property(built, input => {
      const [first, second] = writers.map(names =>
        agreeOn(names, user, plain(input)),
      );
      assert.ok(first !== undefined && "data" in first);
      assert.deepEqual(first, second);
      for (const names of readers) {
        const answer = agreeOn(names, user, first.data);
        assert.ok("data" in answer);
      }
    }),
  );
});

await test("any text is read alike in every entry", async () => {
  const withQuery = (found: string) => "/users/7/edit?" + found;
  const anything = fc.oneof(
    fc.string({ unit: "binary" }),
    fc.webPath(),
    fc.webQueryParameters().map(withQuery),
  );
  await fc.assert(
    fc.property(anything, url => {
      for (const names of readers) agreeOn(names, user, url);
    }),
    { numRuns: 500 },
  );
});

for (const names of pairs) {
  await test(`${names[0]} never throws, whatever it is given`, () => {
    for (const value of odd) {
      agreeOn(names, value, undefined);
      agreeOn(names, user, value);
      agreeOn(names, user, { path: { id: value }, query: { q: value } });
      for (const other of odd) agreeOn(names, value, other);
    }
  });
}

await test("each answer is a result of the library itself", () => {
  const inEffect = forEffect.parse(user, "/");
  assert.ok(Result.isResult(inEffect) && Result.isFailure(inEffect));
  assert.ok(isLeft(forFpTs.parse(user)("/")));
  assert.deepEqual(
    forNeverthrow.parse(user, "/users/7"),
    err({ code: "NoMatch", problem: "tooShort", position: 2 }),
  );
});

await test("a refusal of the program's own conversion passes through", () => {
  const code = conversion<string>({
    read: () => ({ success: false, error: '"code":"x"' }),
    write: written => written,
  });
  const own = route([param("a", code)], { b: code });
  const answer = agreeOn(["parse", "safeParse"], own, "/a?b=1");
  assert.deepEqual(answer, {
    error: { code: "InvalidPathValue", name: "a", expected: '"code":"x"' },
  });
  assert.deepEqual(retagged({ code: '"code":"x"' }), { _tag: '"code":"x"' });
});
