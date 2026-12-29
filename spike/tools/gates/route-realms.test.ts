import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import {
  conversionFaults,
  instant,
  route,
  safeRender,
  safeRoute,
} from "../../src/facade/routes/index.ts";

// A frame of a page is a realm, with an `Object` and a `Date` of its own.

const at = route([], { at: instant });

await test("a date from another realm is a date", () => {
  const date: unknown = runInNewContext("new Date(0)");
  const values = { query: { at: date } };
  assert.deepEqual(Reflect.apply(safeRender, undefined, [at, values]), {
    success: true,
    data: "/?at=1970-01-01T00%3A00%3A00.000Z",
  });
  const faults: unknown = Reflect.apply(conversionFaults, undefined, [
    instant,
    [date],
  ]);
  assert.deepEqual(faults, []);
});

await test("an object of values from another realm is refused", () => {
  const foreign: unknown = runInNewContext("({})");
  assert.deepEqual(Reflect.apply(safeRender, undefined, [at, foreign]), {
    success: false,
    error: { code: "InvalidValues", part: "values" },
  });
  assert.deepEqual(Reflect.apply(safeRoute, undefined, [[], foreign]), {
    success: false,
    error: { code: "InvalidDescription", part: "query" },
  });
});
