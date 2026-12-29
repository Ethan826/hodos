import assert from "node:assert/strict";
import { test } from "node:test";
import {
  repeatedName,
  secondParameter,
} from "../../src/domain/invalid-zipper.ts";
import { none, some } from "../../src/domain/option.ts";
import { fail } from "../../src/domain/result.ts";
import { positionOf, positionOfKey } from "../../src/domain/tree.ts";
import { folder, make, parameter } from "./shared-keys.ts";

await test("a list with one key twice names the clash, or the place", () => {
  assert.deepEqual(
    make(0, ["a1", "q1", "q2"]),
    fail(secondParameter("q1", "q2")),
  );
  assert.deepEqual(make(0, ["q1", "a1", "a2"]), fail(repeatedName(1)));
  // The first entry whose key comes again is reported, with the next one.
  assert.deepEqual(
    make(0, ["q1", "a1", "a2", "q2", "q3"]),
    fail(secondParameter("q1", "q2")),
  );
});

await test("only the very name is found, and its key finds the entry", () => {
  assert.deepEqual(positionOf(parameter("q1"))(folder), some(1));
  assert.deepEqual(positionOf(parameter("q2"))(folder), none());
  assert.deepEqual(positionOfKey(parameter("q2"))(folder), some(1));
});
