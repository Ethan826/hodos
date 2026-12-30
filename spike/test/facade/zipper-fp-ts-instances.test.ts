import assert from "node:assert/strict";
import { test } from "node:test";
import * as C from "fp-ts/lib/Const.js";
import * as E from "fp-ts/lib/Either.js";
import * as F from "fp-ts/lib/Foldable.js";
import * as I from "fp-ts/lib/Identity.js";
import * as S from "fp-ts/lib/string.js";
import {
  Comonad,
  Foldable,
  Traversable,
} from "../../src/facade/fp-ts/zipper/index.ts";
import type { Posix } from "./zipper-subjects.ts";
import { plainSubjects, stateOf } from "./zipper-subjects.ts";

const subjects = plainSubjects(4);
const tell = (focused: Posix<unknown>) => JSON.stringify(stateOf(focused));
const add = (value: number) => value + 1;

await test("the comonad of fp-ts obeys its laws", () => {
  const { extend, extract, map } = Comonad;
  for (const { focused } of subjects) {
    assert.equal(tell(extend(focused, extract)), tell(focused));
    const told = extend(focused, tell);
    assert.equal(extract(told), tell(focused));
    assert.equal(
      tell(extend(told, tell)),
      tell(extend(focused, here => tell(extend(here, tell)))),
    );
    assert.equal(
      tell(map(focused, add)),
      tell(extend(focused, here => add(extract(here)))),
    );
  }
});

await test("the traversable of fp-ts obeys its laws", () => {
  const { foldMap, map, sequence, traverse } = Traversable;
  const list = C.getApplicative(S.Monoid);
  for (const { focused } of subjects) {
    const same = traverse(I.Applicative)(focused, value => value);
    assert.equal(tell(same), tell(focused));
    const step = (value: number) =>
      value < 3 ? E.right(value) : E.left(`bad ${String(value)}`);
    assert.deepEqual(
      E.map(tell)(traverse(E.Applicative)(focused, step)),
      E.map(tell)(sequence(E.Applicative)(map(focused, step))),
    );
    // What the interface asks of `foldMap`.
    assert.equal(
      foldMap(S.Monoid)(focused, String),
      traverse(list)(focused, value => C.make(String(value))),
    );
    const digits = foldMap(S.Monoid)(focused, String);
    const append = (sum: string, value: number) => sum + String(value);
    assert.equal(Traversable.reduce(focused, "", append), digits);
    const prepend = (value: number, sum: string) => String(value) + sum;
    assert.equal(Traversable.reduceRight(focused, "", prepend), digits);
  }
});

await test("functions of fp-ts for any traversable take a zipper", () => {
  const [first] = subjects;
  assert.ok(first !== undefined);
  assert.equal(F.toReadonlyArray(Foldable)(first.focused).length, 1);
});

await test("reduceRight starts from the last item", () => {
  const add = (text: string, item: string) => text + item;
  assert.equal(["a", "b", "c"].reduceRight(add, ""), "cba");
  assert.equal(["a", "b", "c"].reduce(add, ""), "abc");
});
