import assert from "node:assert/strict";
import { test } from "node:test";
import { pipe } from "effect";
import { posix, textOf } from "../../src/facade/index.ts";
import {
  children,
  edit,
  extend,
  extract,
  focus,
  map,
  replace,
  root,
  segments,
  tree,
  zipper,
} from "../../src/facade/zipper/index.ts";
import { untyped } from "../format/returns.ts";

// The functions without `safe` in their names. TypeScript refuses these
// calls, but a value of type `any` can still arrive.

const leaf = tree("posix", 1);
const top = zipper(tree("posix", 0, [[posix.segment("a"), leaf]]));

/** The plain error that says which failure refused a call. */
const refused = (code: string) => ({
  name: "Error",
  message: "Hodos refused the input: " + code,
  cause: { code },
});

const noZippers = [undefined, null, 1, "a", {}, [], leaf, structuredClone(top)];

for (const [name, call] of Object.entries({
  extract,
  children,
  segments,
  focus,
  root,
}))
  await test(name + " throws for a value that is no zipper", () => {
    for (const other of noZippers)
      assert.throws(() => untyped(call, other), refused("NotAZipper"));
  });

await test("zipper throws for a value that is no tree", () => {
  for (const other of [undefined, null, 1, {}, top, structuredClone(leaf)])
    assert.throws(() => untyped(zipper, other), refused("NotATree"));
});

await test("edit throws for a wrong zipper or change", () => {
  const add = (value: number) => value + 1;
  for (const other of noZippers) {
    assert.throws(() => untyped(edit, other, Number), refused("NotAZipper"));
    assert.throws(() => untyped(edit(add), other), refused("NotAZipper"));
  }
  for (const other of [undefined, null, 1, {}]) {
    assert.throws(() => untyped(edit, top, other), refused("NotAFunction"));
    assert.throws(
      () => untyped(pipe, top, untyped(edit, other)),
      refused("NotAFunction"),
    );
  }
});

for (const [name, call] of Object.entries({ extend, map }))
  await test(name + " throws for a wrong zipper or change", () => {
    for (const other of noZippers)
      assert.throws(() => untyped(call, other, Number), refused("NotAZipper"));
    for (const other of [undefined, null, 1, {}])
      assert.throws(() => untyped(call, top, other), refused("NotAFunction"));
    // The zipper is checked first.
    assert.throws(() => untyped(call, null, null), refused("NotAZipper"));
  });

await test("replace throws for a wrong zipper or tree", () => {
  for (const other of noZippers)
    assert.throws(() => untyped(replace, other, leaf), refused("NotAZipper"));
  for (const other of [undefined, 1, top, tree("win32", 1)])
    assert.throws(() => untyped(replace, top, other), refused("NotATree"));
});

await test("an error of the change reaches the caller as it is", () => {
  const change = () => Number(JSON.parse("{"));
  for (const call of [edit, extend, map])
    assert.throws(() => call(top, change), SyntaxError);
});

await test("edit waits for the zipper in a pipe", () => {
  const add = (value: number) => value + 1;
  assert.equal(extract(pipe(top, edit(add), edit(add))), 2);
  assert.equal(extract(edit(top, add)), 1);
  assert.equal(extract(top), 0);
});

await test("a tree keeps an order that is not that of the alphabet", () => {
  const names = ["b", "a", "10", "9", "B"];
  const pairs = names.map(name => [posix.segment(name), leaf] as const);
  const below = children(zipper(tree("posix", 0, pairs)));
  assert.deepEqual(
    below.map(each => segments(each).map(textOf).join("/")),
    names,
  );
});
