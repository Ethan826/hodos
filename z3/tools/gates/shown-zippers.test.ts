import assert from "node:assert/strict";
import { test } from "node:test";
import { inspect } from "node:util";
import { atTop, down } from "../../src/domain/zipper.ts";
import {
  graft,
  present,
  segment,
  treeOf,
} from "../../test/domain/small-trees.ts";

const whole = treeOf(graft);

await test("console.log shows the way to the focus of a zipper", () => {
  assert.equal(
    inspect(present(down(segment("b"))(atTop(whole)))),
    "{ kind: 'posix', segments: [ 'b' ], value: 72 }",
  );
});
