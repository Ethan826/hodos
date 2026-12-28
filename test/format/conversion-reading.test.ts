import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import { conversion } from "../../src/format/conversion.ts";
import { parseRouteLenient } from "../../src/format/route-parse.ts";
import { renderRoute } from "../../src/format/route-render.ts";
import { failureOf, routeOf, successOf } from "./route-fixtures.ts";

/** A conversion whose `read` returns what a careless program might. */
const readingAs = (returned: unknown): unknown =>
  Reflect.apply(conversion, undefined, [
    { read: () => returned, write: () => "x" },
  ]);

/** What the lenient reader says of `/u?x=1` when `read` returns this. */
const readWith = (returned: unknown) =>
  parseRouteLenient(routeOf(["u"], { x: readingAs(returned) }), "/u?x=1");

const refused = (expected: string) => ({
  _tag: "InvalidQuery",
  failures: [{ _tag: "InvalidValue", name: "x", expected }],
});

await test("a read that returns no result is a refusal, not a throw", () => {
  for (const returned of [undefined, null, 7, "text"])
    assert.deepEqual(failureOf(readWith(returned)), refused("another value"));
});

await test("a read gets every text, the empty one too", () => {
  const as = conversion<string>({
    read: data => ({ success: true, data }),
    write: value => value,
  });
  const route = routeOf(["u"], { x: as });
  for (const x of ["", " ", "é", '"', "undefined"]) {
    const url = successOf(renderRoute(route, { query: { x } }));
    assert.deepEqual(successOf(parseRouteLenient(route, url)).query, { x });
  }
});

await test("writing with such a read is a refusal too", () => {
  const route = routeOf(["u"], { x: readingAs(undefined) });
  const failure = { _tag: "UnwritableValue", name: "x" };
  assert.deepEqual(failureOf(renderRoute(route, { query: { x: 1 } })), {
    _tag: "InvalidQuery",
    failures: [{ ...failure, expected: "another value" }],
  });
});

await test("what a read expected is always a text", () => {
  assert.deepEqual(
    failureOf(readWith({ success: false })),
    refused("another value"),
  );
  assert.deepEqual(
    failureOf(readWith({ success: false, error: { secret: 1 } })),
    refused("another value"),
  );
});

await test("only `success: true` is a success", () => {
  assert.deepEqual(
    failureOf(readWith({ success: "no", data: 5 })),
    refused("another value"),
  );
});

await test("no return value of a read makes the readers throw", async () => {
  const check = (returned: unknown) => {
    const result = readWith(returned);
    if ("failure" in result && "failures" in result.failure)
      for (const fault of result.failure.failures)
        assert.equal("expected" in fault && typeof fault.expected, "string");
  };
  await fc.assert(fc.property(fc.anything(), check));
});
