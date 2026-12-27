import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import type { AnyConversion } from "../../src/domain/conversion.ts";
import { isConversion } from "../../src/domain/conversion.ts";
import { list } from "../../src/domain/combined-conversions.ts";
import { conversion } from "../../src/format/conversion.ts";
import {
  boolean,
  instant,
  integer,
  number,
  oneOf,
  text,
} from "../../src/format/conversions.ts";
import { renderRoute } from "../../src/format/route-render.ts";
import {
  failureOf,
  read,
  routeOf,
  successOf,
  write,
} from "./route-fixtures.ts";

const words = oneOf("edit", "y z");
const sizes = oneOf(10, 25, -0, 1.5, 1e21, 2 ** 53);
const yes = oneOf(true);
const lastDate = 8.64e15;

/** Each value with the one text that gives it. */
const spellings: ReadonlyArray<
  readonly [as: AnyConversion, written: string, value: unknown]
> = [
  [text, "", ""],
  [text, "é/😀", "é/😀"],
  [integer, "0", 0],
  [integer, "42", 42],
  [integer, "-3", -3],
  [integer, "9007199254740991", Number.MAX_SAFE_INTEGER],
  [number, "1.5", 1.5],
  [number, "1e+21", 1e21],
  [number, "5e-324", Number.MIN_VALUE],
  [boolean, "true", true],
  [boolean, "false", false],
  [instant, "2020-02-29T23:59:59.999Z", new Date("2020-02-29T23:59:59.999Z")],
  [instant, "+275760-09-13T00:00:00.000Z", new Date(lastDate)],
  [instant, "-271821-04-20T00:00:00.000Z", new Date(-lastDate)],
  [words, "y z", "y z"],
  [sizes, "10", 10],
  [sizes, "0", 0],
  [sizes, "1.5", 1.5],
  [sizes, "1e+21", 1e21],
  [sizes, "9007199254740992", 2 ** 53],
  [yes, "true", true],
  [oneOf("a", "a"), "a", "a"],
  [oneOf(1, 1.0, 0, -0), "0", 0],
];

await test("each conversion reads and writes one spelling", () => {
  for (const [as, written, value] of spellings) {
    assert.deepEqual(successOf(read(as, written)), value, written);
    assert.equal(successOf(write(as, value)), written);
  }
});

const refusedTexts: ReadonlyArray<
  readonly [as: AnyConversion, expected: string, ...ReadonlyArray<string>]
> = [
  [
    integer,
    "a whole number",
    ...["", " 1", "042", "+1", "1.0", "1e3", "-0", "0x1", "9007199254740992"],
  ],
  [number, "a number", "", "1e21", "01", ".5", "1.50", "NaN", "Infinity"],
  [boolean, "true or false", "", "TRUE", "1", "yes"],
  [
    instant,
    "a date and time",
    ...["", "2020-02-29", "2020-02-30T00:00:00.000Z", "2020-02-29T00:00:00Z"],
  ],
  [words, "one of the listed values", "", "Edit", "edit "],
  [
    sizes,
    "one of the listed values",
    ...["", "11", "010", "10.0", "1e1", "-0", " 10", "1e21", "NaN"],
  ],
  [yes, "one of the listed values", "", "false", "1", "TRUE"],
];

await test("another spelling is refused, with what was expected", () => {
  for (const [as, expected, ...others] of refusedTexts) {
    for (const other of others) {
      assert.equal(failureOf(read(as, other)), expected, other);
    }
  }
});

/** A date that is one only by its prototype, and one that hides itself. */
const falseDates: ReadonlyArray<unknown> = [
  Object.create(Date.prototype),
  new Proxy(new Date(0), {}),
];
const refusedValues: ReadonlyArray<
  readonly [as: AnyConversion, ...ReadonlyArray<unknown>]
> = [
  [text, 1, null, undefined, new String("a"), "\ud800"],
  [integer, "7", 7n, null, Object.create(null), NaN, 1.5, 2 ** 53],
  [number, "1", Infinity, NaN, null],
  [boolean, "true", 1, null],
  [instant, Object.assign(new Date(0), { [Symbol.toStringTag]: "Date" })],
  [instant, "2020", 0, null, new Date(NaN), ...falseDates],
  [instant, { [Symbol.toStringTag]: "Date" }],
  [words, "view", null],
  [sizes, "10", 11, NaN, 10n, true, null],
  [yes, false, 1, "true"],
];

await test("a value of another kind is refused, and nothing throws", () => {
  for (const [as, ...values] of refusedValues) {
    for (const value of values) {
      assert.equal(typeof failureOf(write(as, value)), "string");
    }
  }
});

/** A date with a method of its own that gives another time. */
const lyingDate = (method: string, answer: unknown): unknown =>
  Object.defineProperty(new Date(0), method, { value: () => answer });

await test("a date is written with the time that it holds", () => {
  const dates = [
    lyingDate("toISOString", "1970-01-01T00:00:00.001Z"),
    lyingDate("getTime", 1),
    lyingDate("valueOf", 1),
    Object.setPrototypeOf(new Date(0), null),
  ];
  for (const date of dates) {
    assert.equal(successOf(write(instant, date)), "1970-01-01T00:00:00.000Z");
  }
});

await test("both zeros are written as 0", () => {
  assert.equal(successOf(write(integer, -0)), "0");
  assert.equal(successOf(write(number, -0)), "0");
  assert.equal(successOf(write(sizes, -0)), "0");
  assert.equal(successOf(write(sizes, 0)), "0");
});

await test("a text gives back the value that it was written from", async () => {
  const finite = fc.double({ noNaN: true, noDefaultInfinity: true });
  const values = fc.oneof(
    fc.tuple(fc.constant(text), fc.string({ unit: "grapheme" })),
    fc.tuple(fc.constant(integer), fc.maxSafeInteger()),
    fc.tuple(
      fc.constant(number),
      finite.map(value => value + 0),
    ),
    fc.tuple(fc.constant(instant), fc.date({ noInvalidDate: true })),
  );
  const check = ([as, value]: readonly [AnyConversion, unknown]) => {
    assert.deepEqual(successOf(read(as, successOf(write(as, value)))), value);
  };
  await fc.assert(fc.property(values, check));
});

await test("a conversion of the program's own", () => {
  const upper = conversion<{ readonly code: string }>({
    read: written =>
      /^[A-Z]+$/u.test(written)
        ? { success: true, data: { code: written } }
        : { success: false, error: "capital letters" },
    write: ({ code }) => code,
  });
  assert.deepEqual(successOf(read(upper, "AB")), { code: "AB" });
  assert.equal(failureOf(read(upper, "ab")), "capital letters");
  assert.equal(successOf(write(upper, { code: "AB" })), "AB");
  assert.equal(failureOf(write(upper, { code: "ab" })), "capital letters");
});

await test("a conversion keeps the value first read from its result", () => {
  const as = conversion({
    read: written => {
      let reads = 0;
      return {
        success: true,
        get data() {
          reads += 1;
          return reads === 1 ? written : "another value";
        },
      };
    },
    write: (value: string) => value,
  });
  assert.deepEqual(read(as, "a"), { _tag: "Success", success: "a" });
});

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

await test("a value that its own text does not give back is refused", () => {
  const always = (data: unknown): AnyConversion => {
    const read = () => ({ success: true, data });
    const functions = { read, write: String };
    // The types refuse a `read` that gives `undefined`.
    const made: unknown = Reflect.apply(conversion, undefined, [functions]);
    assert.ok(isConversion(made));
    return made;
  };
  const expected = "a value that reads back as it was written";
  assert.equal(failureOf(write(always("a"), "b")), expected);
  assert.equal(successOf(write(always(null), null)), "null");
  assert.equal(failureOf(read(always(undefined), "a")), "another value");
});
