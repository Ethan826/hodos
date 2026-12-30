import assert from "node:assert/strict";
import { test } from "node:test";
import { inspect } from "node:util";
import { graft, treeOf } from "../../test/domain/small-trees.ts";

const whole = treeOf(graft);

await test("console.log shows the names just below the top of a tree", () => {
  assert.equal(
    inspect(whole),
    "{ kind: 'posix', value: 70, names: [ '1', 'b' ] }",
  );
});
