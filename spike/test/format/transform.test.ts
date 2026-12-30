import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import type { AnyConversion } from "../../src/domain/conversion.ts";
import { list, optional } from "../../src/domain/combined-conversions.ts";
import { pipe } from "../../src/domain/flow.ts";
import { describeRoute } from "../../src/domain/route.ts";
import { transform } from "../../src/format/conversion.ts";
import { integer, oneOf } from "../../src/format/conversions.ts";
import { untyped } from "./returns.ts";
import { failureOf, read, successOf, write } from "./route-fixtures.ts";

/** A user in the program, made from a positive whole number. */
interface UserId {
  readonly userId: number;
}
const positive = "a positive whole number";
const userId = pipe(
  integer,
  transform({
    read: (id: number) =>
      id > 0
        ? { success: true, data: { userId: id } }
        : { success: false, error: positive },
    write: (user: UserId) => user.userId,
  }),
);

await test("a wrapped conversion reads and writes the spelling inside", () => {
  assert.deepEqual(read(userId, "42"), {
    _tag: "Success",
    success: { userId: 42 },
  });
  assert.equal(successOf(write(userId, { userId: 42 })), "42");
});

await test("the inner conversion and the wrapper can both refuse", () => {
  for (const other of ["042", "x", "1.5", ""])
    assert.equal(failureOf(read(userId, other)), "a whole number", other);
  for (const other of ["0", "-3"])
    assert.equal(failureOf(read(userId, other)), positive, other);
  assert.equal(failureOf(write(userId, { userId: 0 })), positive);
  assert.equal(failureOf(write(userId, { userId: 1.5 })), "a whole number");
  assert.equal(failureOf(write(userId, { userId: "1" })), "a whole number");
  assert.equal(failureOf(write(userId, undefined)), "another value");
});

/** Changes nothing, for any conversion. */
const unchanged = transform({
  read: (data: number) => ({ success: true, data }),
  write: (value: number) => value,
});
const half = {
  read: (even: number) =>
    even % 2 === 0
      ? ({ success: true, data: even / 2 } as const)
      : ({ success: false, error: "an even number" } as const),
  write: (value: number) => value * 2,
};
const shift = {
  read: (value: number) => ({ success: true, data: value - 1 }) as const,
  write: (value: number) => value + 1,
};
/** `half` and then `shift`, as one step. */
const both = {
  read: (value: number) => {
    const halved = half.read(value);
    return halved.success ? shift.read(halved.data) : halved;
  },
  write: (value: number) => half.write(shift.write(value)),
};

await test("wrapping keeps identity and composition", async () => {
  const twice = pipe(integer, transform(half), transform(shift));
  const once = pipe(integer, transform(both));
  const same = pipe(integer, unchanged);
  const isSame = (left: AnyConversion, right: AnyConversion) => {
    const check = (value: number, written: string) => {
      assert.deepEqual(read(left, String(value)), read(right, String(value)));
      assert.deepEqual(read(left, written), read(right, written));
      assert.deepEqual(write(left, value), write(right, value));
    };
    return fc.assert(fc.property(fc.maxSafeInteger(), fc.string(), check));
  };
  await isSame(twice, once);
  await isSame(same, integer);
});

const describedWith = (as: unknown) => [
  describeRoute([{ name: "x", as }], {}),
  describeRoute([], { x: as }),
];

await test("wrapping refuses what a list refuses, when described", () => {
  const invalid = { _tag: "InvalidConversion", name: "x" };
  const misplaced = { _tag: "MisplacedConversion", name: "x" };
  for (const stranger of [undefined, null, 7, {}, untyped(transform, {})])
    for (const answer of describedWith(untyped(unchanged, stranger)))
      assert.deepEqual(failureOf(answer), invalid);
  for (const functions of [{}, null, undefined, { read: half.read }, 7])
    for (const answer of describedWith(
      untyped(untyped(transform, functions) ?? {}, integer),
    ))
      assert.deepEqual(failureOf(answer), invalid);
  for (const inner of [list(integer), optional(integer)])
    for (const answer of describedWith(untyped(unchanged, inner)))
      assert.deepEqual(failureOf(answer), misplaced);
});

await test("a wrapped choice is checked for a path when described", () => {
  const tab = pipe(
    oneOf("a", "a/b"),
    transform({
      read: (name: "a" | "a/b") => ({ success: true, data: { name } }),
      write: ({ name }: { readonly name: "a" | "a/b" }) => name,
    }),
  );
  const [inPath, inQuery] = describedWith(tab);
  assert.ok(inPath !== undefined && inQuery !== undefined);
  assert.deepEqual(failureOf(inPath), {
    _tag: "MisplacedConversion",
    name: "x",
  });
  assert.ok("success" in inQuery);
});
