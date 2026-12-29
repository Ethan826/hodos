import assert from "node:assert/strict";
import { test } from "node:test";

// What the zippers need JavaScript to do. Each test has a control: something
// close to it that must behave in another way. If a control behaves the same,
// the test does not show what it says. No test here runs code of Hodos.

await test("fromEntries makes an own property called __proto__", () => {
  const made: object = Object.fromEntries([["__proto__", 7]]);
  assert.ok(Object.hasOwn(made, "__proto__"));
  assert.equal(Object.getPrototypeOf(made), Object.prototype);
  const control: Record<string, unknown> = {};
  const key = ["__pro", "to__"].join("");
  control[key] = 7;
  assert.equal(Object.hasOwn(control, key), false);
});

await test("hasOwn does not find the members that every object has", () => {
  const made: object = Object.fromEntries([["a", 0]]);
  assert.equal(Object.hasOwn(made, "constructor"), false);
  assert.ok(Object.hasOwn(made, "a"));
  // The control: `in` finds it, and so would a plain read.
  assert.ok("constructor" in made);
});

await test("of two entries with one name, fromEntries keeps the later", () => {
  const pairs = [
    ["a", 0],
    ["b", 1],
    ["a", 2],
  ] as const;
  assert.deepEqual(Object.fromEntries(pairs), { a: 2, b: 1 });
  const control = pairs.find(([name]) => name === "a");
  assert.deepEqual(control, ["a", 0]);
});

await test("an object does not keep the order of names, a list does", () => {
  const names = ["b", "1", "a", "0"];
  const pairs = names.map((name, index) => [name, index] as const);
  const made = Object.fromEntries(pairs);
  assert.deepEqual(Object.keys(made), ["0", "1", "b", "a"]);
  assert.deepEqual(
    pairs.map(([name]) => name),
    names,
  );
});

await test("names that differ in case or Unicode form are two keys", () => {
  const names = ["é", "e\u0301", "É", "a", "A"];
  const made = Object.fromEntries(names.map((name, index) => [name, index]));
  assert.equal(Object.keys(made).length, names.length);
  const normalized = names.map(name => name.normalize("NFC"));
  assert.equal(new Set(normalized).size, names.length - 1);
});

await test("concat joins two lists and does not open the lists in them", () => {
  assert.deepEqual([[1, [2]]].concat([[3, [4]]]), [
    [1, [2]],
    [3, [4]],
  ]);
  assert.deepEqual([[1, [2]]].flat(2), [1, 2]);
});

await test("reduceRight starts from the last item", () => {
  const add = (text: string, item: string) => text + item;
  assert.equal(["a", "b", "c"].reduceRight(add, ""), "cba");
  assert.equal(["a", "b", "c"].reduce(add, ""), "abc");
});

await test("a frozen list and a frozen object refuse a change", () => {
  const list: ReadonlyArray<number> = Object.freeze([1]);
  assert.equal(Reflect.set(list, 0, 2), false);
  assert.equal(Reflect.set(Object.freeze({ a: 1 }), "a", 2), false);
  const inner = { a: 1 };
  const outer = Object.freeze({ inner });
  // The control: freezing goes one level deep, so each level is frozen.
  assert.ok(Reflect.set(outer.inner, "a", 2));
  assert.equal(inner.a, 2);
});

await test("a call inside a call fills the stack at 100,000 levels", () => {
  const size = 100_000;
  const deep = (left: number): number => (left === 0 ? 0 : 1 + deep(left - 1));
  assert.throws(() => deep(size), RangeError);
  const count = Array.from({ length: size }).reduce<number>(sum => sum + 1, 0);
  assert.equal(count, size);
});

await test("structuredClone loses a property behind a symbol", () => {
  const key = Symbol("key");
  const copy: object = structuredClone({ [key]: 1, a: 2 });
  assert.equal(key in copy, false);
  assert.deepEqual(copy, { a: 2 });
});
