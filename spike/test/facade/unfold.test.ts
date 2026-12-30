import assert from "node:assert/strict";
import { test } from "node:test";
import { Array as EffectArray, Option as EffectOption } from "effect";
import { none, some } from "../../src/domain/option.ts";
import { doublings, unfold } from "../../src/domain/unfold.ts";
import { attempt } from "../format/returns.ts";

const below = (end: number) => (count: number) =>
  count < end
    ? some<readonly [number, number]>([count * 2, count + 1])
    : none();

const effectBelow = (end: number) => (count: number) =>
  count < end
    ? EffectOption.some<readonly [number, number]>([count * 2, count + 1])
    : EffectOption.none();

await test("unfold gives the list of Effect's unfold", () => {
  for (let end = 0; end <= 70; end += 1)
    assert.deepEqual(
      unfold(below(end))(0),
      EffectArray.unfold(0, effectBelow(end)),
      String(end),
    );
});

await test("unfold calls its step once for each item, and once to stop", () => {
  const seen: Array<number> = [];
  const step = (count: number) => {
    seen.push(count);
    return below(5)(count);
  };
  unfold(step)(0);
  assert.deepEqual(seen, [0, 1, 2, 3, 4, 5]);
});

await test("an item that is a list stays one item", () => {
  type Item = readonly [number, readonly [number]];
  const step = (count: number) =>
    count < 3
      ? some<readonly [Item, number]>([[count, [count]], count + 1])
      : none();
  assert.deepEqual(unfold(step)(0), [
    [0, [0]],
    [1, [1]],
    [2, [2]],
  ]);
});

await test("the doublings are enough for the longest list there can be", () => {
  const longest = 2 ** 32 - 1;
  assert.equal(new Array<unknown>(longest).length, longest);
  assert.throws(() => new Array<unknown>(longest + 1), RangeError);
  assert.ok(2 ** doublings >= longest);
});

/** The same list by recursion, as a control for the depth of the stack. */
const recursive = (count: number, end: number): ReadonlyArray<number> =>
  count < end ? [count].concat(recursive(count + 1, end)) : [];

await test("a million steps do not fill the stack, and recursion does", () => {
  const size = 1_000_000;
  assert.equal(unfold(below(size))(0).length, size);
  const control = attempt(() => recursive(0, size));
  assert.ok("failure" in control);
  assert.match(String(control.failure), /RangeError/);
});
