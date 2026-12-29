import assert from "node:assert/strict";
import { test } from "node:test";
import type { AnyConversion } from "../../src/domain/conversion.ts";
import { isConversion, partsOf } from "../../src/domain/conversion.ts";
import { listOf, strictEqual } from "../../src/domain/equivalence.ts";
import type { Reading } from "../../src/format/conversion.ts";
import { conversion, transform } from "../../src/format/conversion.ts";
import { instant, integer, text } from "../../src/format/conversions.ts";
import { pair } from "../../src/format/pair.ts";
import { untyped } from "./returns.ts";
import {
  failureOf,
  read,
  successOf,
  withoutIterator,
  write,
} from "./route-fixtures.ts";

await test("the two functions can be methods that use their object", () => {
  const functions = {
    prefix: "id-",
    read(written: string) {
      const data = written.slice(this.prefix.length);
      return { success: true, data } as const;
    },
    write(value: string) {
      return this.prefix + value;
    },
  };
  const as = conversion(functions);
  assert.equal(successOf(read(as, "id-7")), "7");
  assert.equal(successOf(write(as, "7")), "id-7");
});

await test("an absent value never reaches a program's write", () => {
  const given: Array<unknown> = [];
  const as = conversion({
    read: (data: string) => ({ success: true, data }),
    write: (value: string) => {
      given.push(value);
      return value;
    },
  });
  assert.equal(failureOf(write(as, undefined)), "another value");
  assert.deepEqual(given, []);
});

await test("an own call property cannot replace a conversion method", () => {
  const readText = (data: string): Reading<string> => ({ success: true, data });
  const wrongCall = () => ({ success: true, data: "another text" });
  const functions = Object.assign(() => "unused", {
    read: Object.assign(readText, { call: wrongCall }),
    write: Object.assign((value: string) => value, { call: wrongCall }),
  });
  const as = conversion(functions);
  assert.equal(successOf(read(as, "x")), "x");
  assert.equal(successOf(write(as, "x")), "x");
});

/** What reading `x` gives with a `read` that returns this value. */
const readingOf = (returned: unknown) => {
  const as = untyped(conversion, { read: () => returned, write: () => "x" });
  assert.ok(isConversion(as));
  return read(as, "x");
};

await test("a program's read that returns no result is a refusal", () => {
  const wrong = [
    ...[undefined, null, 7, "text", {}, { success: "yes", data: 1 }],
    ...[{ success: false }, { success: false, error: { secret: 1 } }],
    { success: true, data: undefined },
  ];
  for (const returned of wrong)
    assert.equal(failureOf(readingOf(returned)), "another value");
  const refused = { success: false, error: "a word" };
  assert.equal(failureOf(readingOf(refused)), "a word");
  assert.equal(successOf(readingOf({ success: true, data: null })), null);
});

await test("only an explicit false result supplies a refusal reason", () => {
  for (const returned of [
    { error: "ignored" },
    { success: 0, error: "ignored" },
    { success: "false", error: "ignored" },
  ]) {
    assert.deepEqual(readingOf(returned), {
      _tag: "Failure",
      failure: "another value",
    });
  }
});

const isSame = (as: AnyConversion, left: unknown, right: unknown) =>
  partsOf(as).codec.equals(left, right);

await test("two pairs are the same if both of their halves are", () => {
  const as = pair(instant, pair(integer, text));
  const value = (time: number, whole: number, word: string) => [
    new Date(time),
    [whole, word],
  ];
  assert.ok(isSame(as, value(0, 1, "a"), value(0, 1, "a")));
  assert.ok(!isSame(as, value(0, 1, "a"), value(1, 1, "a")));
  assert.ok(!isSame(as, value(0, 1, "a"), value(0, 2, "a")));
  assert.ok(!isSame(as, value(0, 1, "a"), value(0, 1, "b")));
  assert.ok(!isSame(as, value(0, 1, "a"), [new Date(0)]));
});

await test("pairs are compared by index, whatever their iterators are", () => {
  const as = pair(integer, text);
  const left = withoutIterator([1, "a"]);
  assert.equal(isSame(as, left, [1, "a"]), true);
  assert.equal(isSame(as, left, [1, "b"]), false);
});

type Nested = readonly [readonly [Date, Date], string];

await test("a wrapped value is compared by its data, or as inside", () => {
  const boxed = conversion({
    read: (written: string) => ({ success: true, data: [written] }),
    write: ([written = ""]: ReadonlyArray<string>) => written,
  });
  assert.ok(isSame(boxed, ["a", new Date(1)], ["a", new Date(1)]));
  assert.ok(!isSame(boxed, ["a", new Date(1)], ["a", new Date(2)]));
  assert.ok(!isSame(boxed, ["a"], ["a", "b"]));
  assert.ok(!isSame(boxed, ["a"], "a"));
  // Hodos compares unknown data one level deep, and a pair compares its own.
  const same = transform({
    read: (data: Nested) => ({ success: true, data }),
    write: (value: Nested) => value,
  });
  const inside = same(pair(pair(instant, instant), text));
  const value = (time: number): Nested => [[new Date(1), new Date(time)], "a"];
  assert.ok(isSame(inside, value(2), value(2)));
  assert.ok(!isSame(inside, value(2), value(3)));
});

await test("two lists are compared item by item", () => {
  const isSameList = listOf(strictEqual);
  assert.ok(isSameList([], []));
  assert.ok(isSameList([1, "a"], [1, "a"]));
  assert.ok(!isSameList([1, 2], [2, 1]));
  assert.ok(!isSameList([1], [1, 2]));
  assert.ok(!isSameList("a", "a"));
});
