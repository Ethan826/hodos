import assert from "node:assert/strict";
import { test } from "node:test";
import type { AnyConversion } from "../../src/domain/conversion.ts";
import { partsOf } from "../../src/domain/conversion.ts";
import { describeRoute } from "../../src/domain/route.ts";
import { conversion } from "../../src/format/conversion.ts";
import { instant, integer, oneOf, text } from "../../src/format/conversions.ts";
import { pair } from "../../src/format/pair.ts";
import { untyped } from "./returns.ts";
import { failureOf, read, successOf, write } from "./route-fixtures.ts";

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

await test("choices of two kinds are refused when described", () => {
  const lists = [["a", 1], [1, "a"], [true, "a"], [1, true], [1, NaN], []];
  for (const choices of lists) {
    const described = describeRoute([], { x: untyped(oneOf, ...choices) });
    const expected = { _tag: "InvalidConversion", name: "x" };
    assert.deepEqual(failureOf(described), expected, String(choices));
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
