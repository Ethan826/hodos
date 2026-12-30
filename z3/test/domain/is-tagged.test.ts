import assert from "node:assert/strict";
import { test } from "node:test";
import { isTagged } from "../../src/domain/is-tagged.ts";

type Fault =
  | { readonly _tag: "Fragment"; readonly index: number }
  | { readonly _tag: "NoMatch" };

const isFragment = isTagged("Fragment");

/** Compiles only if the guard narrows the type. */
const indexOf = (fault: Fault): number =>
  isFragment(fault) ? fault.index : -1;

await test("a guard accepts its own tag and no other", () => {
  assert.equal(indexOf({ _tag: "Fragment", index: 3 }), 3);
  assert.equal(indexOf({ _tag: "NoMatch" }), -1);
  assert.equal(isTagged("fragment")({ _tag: "Fragment" }), false);
  assert.equal(isTagged("")({ _tag: "Fragment" }), false);
});
