import assert from "node:assert/strict";
import { test } from "node:test";
import { posix } from "../../src/facade/index.ts";
import {
  extract,
  safeDown,
  tree,
  zipper,
} from "../../src/facade/zipper/index.ts";
import type { Nav } from "./zipper-nav.ts";
import { go, isCanonical, join, navsOf, reduce, stay } from "./zipper-nav.ts";
import {
  absent,
  alphabet,
  pathTo,
  plainSubjects,
  stateOf,
} from "./zipper-subjects.ts";

// Every tree with at most four entries, with the focus at each entry. Such a
// tree is at most three levels deep below its top, so three ups and three
// names reach every entry from every other one.

const small = plainSubjects(4);
const deepest = 3;

await test("S6a: the paths that go up and down are a monoid", () => {
  const navs = navsOf(["a", "b"], 3, 3);
  assert.equal(navs.length, 4 * 15);
  for (const first of navs) {
    assert.deepEqual(join(stay, first), first);
    assert.deepEqual(join(first, stay), first);
    for (const second of navs)
      for (const third of navs)
        assert.deepEqual(
          join(join(first, second), third),
          join(first, join(second, third)),
        );
  }
});

/** Where a move ends. A tree has no value twice, so this is enough. */
const endOf = (result: ReturnType<typeof go>) =>
  result.success ? pathTo(result.data) + String(extract(result.data)) : "none";

await test("S6b: if two moves succeed, the joined move ends there too", () => {
  const navs = navsOf([...alphabet, absent], 2, 2);
  let pairs = 0;
  for (const { focused } of small)
    for (const first of navs) {
      const middle = go(focused, first);
      if (!middle.success) continue;
      for (const second of navs) {
        const last = go(middle.data, second);
        if (!last.success) continue;
        pairs += 1;
        assert.equal(endOf(go(focused, join(first, second))), endOf(last));
      }
    }
  assert.ok(pairs > 3000, String(pairs));
});

await test("S6c is false: the joined move can succeed alone", () => {
  // Down to a name that is missing, and then up. Step by step the first move
  // fails. Joined, the two cancel, and nothing is left to fail.
  const top = zipper(tree("posix", 0));
  const intoMissing: Nav = { ups: 0, names: ["missing"] };
  const back: Nav = { ups: 1, names: [] };
  assert.deepEqual(go(top, intoMissing), {
    success: false,
    error: { code: "MissingEntry" },
  });
  assert.deepEqual(join(intoMissing, back), stay);
  const joined = go(top, join(intoMissing, back));
  assert.ok(joined.success);
  assert.deepEqual(stateOf(joined.data), stateOf(top));
});

await test("S7: one canonical move leads from each entry to each other", () => {
  const navs = navsOf(alphabet, deepest, deepest);
  for (const { focused, state } of small) {
    const canonical = navs.filter(nav => isCanonical(focused, nav));
    const ends = canonical
      .map(nav => go(focused, nav))
      .flatMap(result => (result.success ? [pathTo(result.data)] : []));
    const everyEntry = state.rows.map(([path]) => path);
    assert.deepEqual(ends.sort(), everyEntry.sort());
  }
});

await test("S7b: reduce gives the canonical move to the same entry", () => {
  const navs = navsOf(alphabet, deepest, deepest);
  let shortened = 0;
  for (const { focused } of small)
    for (const nav of navs) {
      const result = go(focused, nav);
      if (!result.success) continue;
      const reduced = reduce(focused, nav);
      assert.ok(isCanonical(focused, reduced));
      assert.equal(endOf(go(focused, reduced)), endOf(result));
      if (reduced !== nav) shortened += 1;
    }
  assert.ok(shortened > 100, String(shortened));
});

await test("S7b: joining canonical moves need not give a canonical one", () => {
  const top = zipper(
    tree("posix", 0, [[posix.segment("a"), tree("posix", 1)]]),
  );
  const inA = safeDown(top, posix.segment("a"));
  assert.ok(inA.success);
  const joined = join({ ups: 1, names: [] }, { ups: 0, names: ["a"] });
  assert.deepEqual(joined, { ups: 1, names: ["a"] });
  assert.equal(isCanonical(inA.data, joined), false);
  assert.deepEqual(reduce(inA.data, joined), stay);
});
