import assert from "node:assert/strict";
import { test } from "node:test";
import type { AnyRoute } from "../../src/domain/route.ts";
import { checkRoute, describeRoute } from "../../src/domain/route.ts";
import { list, optional } from "../../src/domain/combined-conversions.ts";
import { conversion } from "../../src/format/conversion.ts";
import { integer, oneOf, text } from "../../src/format/conversions.ts";
import { pair } from "../../src/format/pair.ts";
import { untyped } from "./returns.ts";
import { failureOf, routeOf, successOf } from "./route-fixtures.ts";

const user = routeOf(["u", { name: "id", as: integer }]);

/** Values that are no route and no conversion. */
const strangers: ReadonlyArray<unknown> = [
  undefined,
  null,
  7,
  "/u",
  {},
  [],
  () => user,
  structuredClone({ ...user }),
];

await test("a route passes the check as the same object", () => {
  const checked: AnyRoute = successOf(checkRoute(user));
  assert.equal(checked, user);
});

/** What takes a conversion, called with something else. */
const wraps = (stranger: unknown): ReadonlyArray<unknown> => [
  stranger,
  untyped(list, stranger),
  untyped(optional, stranger),
  untyped(optional, untyped(list, stranger)),
  untyped(list, untyped(optional, stranger)),
  untyped(pair, stranger, integer),
  untyped(pair, integer, stranger),
  untyped(pair, untyped(list, stranger), integer),
];

await test("a value that is no conversion is InvalidConversion", () => {
  const refused = { _tag: "InvalidConversion", name: "x" };
  for (const stranger of [...strangers, user]) {
    for (const as of wraps(stranger)) {
      const inPath = describeRoute([{ name: "x", as }], {});
      assert.deepEqual(failureOf(inPath), refused);
      assert.deepEqual(failureOf(describeRoute([], { x: as })), refused);
    }
  }
});

await test("choices that are no choices are InvalidConversion", () => {
  const refused = { _tag: "InvalidConversion", name: "x" };
  const symbol = Symbol("a");
  for (const choices of [
    ...[[null], [{}], [1n], [symbol], ["a", undefined], [["a"]]],
    ...[[NaN], [Infinity], [1, -Infinity], [true, "true"], ["1", 1], [1, "a"]],
    [],
  ]) {
    const as = untyped(oneOf, ...choices);
    const inPath = describeRoute([{ name: "x", as }], {});
    assert.deepEqual(failureOf(inPath), refused);
    assert.deepEqual(failureOf(describeRoute([], { x: as })), refused);
  }
});

await test("an item of a path that is no name or parameter is refused", () => {
  const refused = { _tag: "InvalidDescription", part: "path" };
  const items = [7, null, [], text, { name: 5, as: text }, { as: text }];
  for (const item of items)
    assert.deepEqual(failureOf(describeRoute(["u", item], {})), refused);
});

await test("a parameter with another key is refused, and not ignored", () => {
  const refused = { _tag: "InvalidDescription", part: "path" };
  const parameter = { name: "id", as: text };
  const hidden = Object.defineProperty({ ...parameter }, "optional", {
    value: true,
  });
  const extras = [{ optional: true }, { note: undefined }, { [Symbol()]: 1 }];
  const items = [...extras.map(extra => ({ ...parameter, ...extra })), hidden];
  for (const item of items)
    assert.deepEqual(failureOf(describeRoute(["u", item], {})), refused);
  assert.ok("success" in describeRoute(["u", parameter], {}));
});

await test("a path with a hole or a name of its own is refused", () => {
  const refused = { _tag: "InvalidDescription", part: "path" };
  const paths = [new Array(1), Object.assign(["u"], { extra: "v" })];
  for (const path of paths)
    assert.deepEqual(failureOf(describeRoute(path, {})), refused);
});

await test("a conversion needs both of its functions", () => {
  const read = (data: string) => ({ success: true, data });
  const wrong = [{ read }, { write: String }, { read: 1, write: 2 }, 7, read];
  for (const functions of [...wrong, {}, null, undefined]) {
    const as = untyped(conversion, functions);
    const described = describeRoute([], { x: as });
    const refused = { _tag: "InvalidConversion", name: "x" };
    assert.deepEqual(failureOf(described), refused);
  }
});
