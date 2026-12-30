import assert from "node:assert/strict";
import { test } from "node:test";
import { apply, pipe } from "../../src/domain/flow.ts";

await test("pipe and apply call every step once in order", () => {
  const calls: Array<string> = [];
  const first = (value: number) => {
    calls.push("first");
    return value + 1;
  };
  const second = (value: number) => {
    calls.push("second");
    return value * 2;
  };
  const third = (value: number) => {
    calls.push("third");
    return String(value);
  };
  const fourth = (value: string) => {
    calls.push("fourth");
    return "[" + value + "]";
  };
  assert.equal(pipe(2, first, second, third, fourth), "[6]");
  assert.equal(pipe(2, first, second, third), "6");
  assert.equal(pipe(2, first, second), 6);
  assert.equal(pipe(2, first), 3);
  assert.equal(apply(2)(first), 3);
  assert.deepEqual(calls, [
    "first",
    "second",
    "third",
    "fourth",
    "first",
    "second",
    "third",
    "first",
    "second",
    "first",
    "first",
  ]);
});
