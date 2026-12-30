import assert from "node:assert/strict";
import { test } from "node:test";
import { list } from "../../src/domain/combined-conversions.ts";
import { conversion } from "../../src/format/conversion.ts";
import { renderRoute } from "../../src/format/route-render.ts";
import { routeOf } from "./route-fixtures.ts";

await test("a custom conversion cannot write an absent list item", () => {
  const custom = conversion({
    read: (data: string) => ({ success: true, data }),
    write: String,
  });
  const route = routeOf([], { tag: list(custom) });
  const values = { query: { tag: ["a", undefined] } };
  assert.deepEqual(renderRoute(route, values), {
    _tag: "Failure",
    failure: {
      _tag: "InvalidQuery",
      failures: [
        {
          _tag: "UnwritableValue",
          name: "tag",
          position: 1,
          expected: "another value",
        },
      ],
    },
  });
});
