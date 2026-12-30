import assert from "node:assert/strict";
import { test } from "node:test";
import { equals } from "../../src/domain/path.ts";
import type { Segment } from "../../src/domain/segment.ts";
import { checkNames } from "../../src/domain/segments.ts";
import { name, win32 } from "./fixtures.ts";

await test("Windows constructors are total on 200,000-name arrays", () => {
  const size = 200_000;
  const segment = name(win32, "a");
  const check = () => {
    const names = Array<Segment<"win32">>(size).fill(segment);
    const directory = win32.directory(names);
    const from = win32.directoryFrom(Array<string>(size).fill("a"));
    assert.ok("success" in from);
    assert.equal(equals(directory, from.success), true);
    const sparse = new Array<Segment<"win32">>(size);
    sparse[0] = segment;
    sparse[size - 1] = segment;
    const checked = checkNames("win32")(sparse);
    assert.deepEqual(checked, {
      _tag: "Failure",
      failure: { _tag: "NotAList" },
    });
  };
  assert.doesNotThrow(check);
});
