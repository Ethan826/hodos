import assert from "node:assert/strict";
import { test } from "node:test";
import {
  conversion,
  conversionFaults,
  instant,
  integer,
  list,
  number,
  oneOf,
  optional,
  pair as pairOf,
  text,
  transform,
} from "../../src/facade/routes/index.ts";
import { untyped } from "../format/returns.ts";
import { thrownBy } from "./thrown.ts";

/** Two decimals, as for a price. It loses the rest. */
const price = conversion<number>({
  read: written => ({ success: true, data: Number(written) }),
  write: value => value.toFixed(2),
});

const pair = conversion<ReadonlyArray<string>>({
  read: written => ({ success: true, data: written.split("-") }),
  write: values => values.join("-"),
});

const point = conversion<{ readonly x: number }>({
  read: written => ({ success: true, data: { x: Number(written) } }),
  write: ({ x }) => String(x),
});

await test("a lawful conversion has no faults", () => {
  assert.deepEqual(conversionFaults(text, ["", "a b", "/", "é😀"]), []);
  assert.deepEqual(conversionFaults(integer, [0, -0, -3]), []);
  assert.deepEqual(conversionFaults(number, [1.5, 1e21]), []);
  assert.deepEqual(conversionFaults(oneOf("a", "b"), ["a", "b"]), []);
});

await test("a value that changes is given back with what was read", () => {
  assert.deepEqual(conversionFaults(price, [1, 1.005, 2.5]), [
    { problem: "changed", value: 1.005, read: 1 },
  ]);
});

await test("a value that cannot be written is given back with a reason", () => {
  assert.deepEqual(conversionFaults(integer, [1, 1.5]), [
    { problem: "unwritable", value: 1.5, expected: "a whole number" },
  ]);
  assert.deepEqual(conversionFaults(text, ["\ud800"]), [
    {
      problem: "unwritable",
      value: "\ud800",
      expected: "a text without half of a surrogate pair",
    },
  ]);
});

await test("lists and dates are compared by what they hold", () => {
  const dates = [new Date(0), new Date("2020-02-29T12:00:00Z")];
  assert.deepEqual(conversionFaults(instant, dates), []);
  assert.deepEqual(conversionFaults(list(instant), [dates, []]), []);
  assert.deepEqual(conversionFaults(pair, [["a", "b"]]), []);
  assert.deepEqual(conversionFaults(pair, [["a-b"]]), [
    {
      problem: "changed",
      value: ["a-b"],
      read: ["a", "b"],
    },
  ]);
});

await test("pairs are compared half by half, however deep they are", () => {
  const day = new Date(0);
  const nested = pairOf(pairOf(text, instant), integer);
  assert.deepEqual(conversionFaults(nested, [[["a,b", day], 1]]), []);
  assert.deepEqual(conversionFaults(list(nested), [[[["", day], 0]]]), []);
  const priced = pairOf(pairOf(integer, price), text);
  assert.deepEqual(conversionFaults(list(priced), [[[[1, 1.005], "a"]]]), [
    {
      problem: "changed",
      value: [[[1, 1.005], "a"]],
      read: [[[1, 1], "a"]],
    },
  ]);
});

await test("a wrapped value is compared as the one inside, or by item", () => {
  type Row = readonly [readonly [string, number], number];
  const rows = pairOf(pairOf(text, integer), integer);
  const branded = transform({
    read: (data: Row) => ({ success: true, data }),
    write: (value: Row) => value,
  })(rows);
  assert.deepEqual(conversionFaults(branded, [[["a", 1], 2]]), []);
  const days = transform({
    read: (time: number) => ({ success: true, data: [new Date(time)] }),
    write: ([day]: ReadonlyArray<Date>) => Number(day),
  })(integer);
  assert.deepEqual(conversionFaults(days, [[new Date(7)]]), []);
});

await test("an item that appears while reading is a change", () => {
  const growing = conversion<ReadonlyArray<string>>({
    read: written => ({ success: true, data: [written, "new"] }),
    write: values => values.join("").replace("new", ""),
  });
  assert.deepEqual(conversionFaults(growing, [["a"], ["a", "new"]]), [
    { problem: "changed", value: ["a"], read: ["a", "new"] },
  ]);
});

await test("a list is written as a query writes it", () => {
  assert.deepEqual(conversionFaults(list(text), [["a", ""], ["b"]]), [
    {
      problem: "unwritable",
      value: ["a", ""],
      position: 1,
      expected: "a text that is not empty",
    },
  ]);
  const expected = "a whole number";
  assert.deepEqual(conversionFaults(list(integer), [[1, 1.5]]), [
    { problem: "unwritable", value: [1, 1.5], position: 1, expected },
  ]);
  assert.deepEqual(conversionFaults(list(price), [[1, 1.005]]), [
    {
      problem: "changed",
      value: [1, 1.005],
      read: [1, 1],
    },
  ]);
});

await test("an absent value is no fault of an optional conversion", () => {
  const tried = (tested: unknown): unknown =>
    Reflect.apply(conversionFaults, undefined, [tested, [undefined, 1]]);
  assert.deepEqual(tried(optional(integer)), []);
  assert.deepEqual(tried(integer), [
    { problem: "unwritable", value: undefined, expected: "a value" },
  ]);
  assert.deepEqual(conversionFaults(optional(price), [1.005]), [
    { problem: "changed", value: 1.005, read: 1 },
  ]);
});

await test("other objects need a comparison of the program", () => {
  const values = [{ x: 1 }];
  assert.deepEqual(conversionFaults(point, values), [
    { problem: "changed", value: { x: 1 }, read: { x: 1 } },
  ]);
  const same = (left: { readonly x: number }, right: { readonly x: number }) =>
    left.x === right.x;
  assert.deepEqual(conversionFaults(point, values, same), []);
  const absent: unknown = Reflect.apply(conversionFaults, undefined, [
    optional(point),
    [undefined],
    same,
  ]);
  assert.deepEqual(absent, [], "the comparison never gets an absent value");
  const never = () => false;
  assert.equal(conversionFaults(integer, [1], never).length, 1);
});

await test("something that is no conversion throws, as in a route", () => {
  const rows: ReadonlyArray<readonly [code: string, wrong: unknown]> = [
    ["InvalidConversion", 7],
    ["InvalidConversion", null],
    ["InvalidConversion", untyped(conversion, {})],
    ["MisplacedConversion", untyped(list, list(text))],
  ];
  for (const [code, wrong] of rows) {
    const call = () => untyped(conversionFaults, wrong, ["a"]);
    assert.deepEqual(thrownBy(call), {
      message: "Hodos refused the input: " + code,
      cause: { code, name: "value" },
    });
  }
});

await test("values that are no list are refused, and not passed", () => {
  const strangers = [7, undefined, null, new Set([1.5]), { 0: 1.5 }];
  for (const values of [...strangers, new Array(3), new Array(1).concat(2)]) {
    const call = () => untyped(conversionFaults, optional(integer), values);
    assert.deepEqual(thrownBy(call), {
      message: "Hodos refused the input: NotAList",
      cause: { code: "NotAList" },
    });
  }
});

await test("a comparison that is no function is refused before any use", () => {
  for (const equals of [7, null, "===", {}]) {
    for (const values of [[1], []]) {
      const call = () => untyped(conversionFaults, integer, values, equals);
      assert.deepEqual(thrownBy(call), {
        message: "Hodos refused the input: NotAFunction",
        cause: { code: "NotAFunction" },
      });
    }
  }
  assert.deepEqual(untyped(conversionFaults, integer, [1], undefined), []);
});

await test("the values are checked before the comparison", () => {
  const call = () => untyped(conversionFaults, integer, 7, 7);
  assert.deepEqual(thrownBy(call).cause, { code: "NotAList" });
  const both = () => untyped(conversionFaults, 7, [1], 7);
  assert.deepEqual(thrownBy(both).cause, { code: "NotAFunction" });
});

await test("a comparison gets the value first, and then what was read", () => {
  const wasRounded = (value: number, read: number) =>
    value === 1.005 && read === 1;
  assert.deepEqual(conversionFaults(price, [1.005], wasRounded), []);
});
