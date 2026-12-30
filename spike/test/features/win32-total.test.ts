import assert from "node:assert/strict";
import { test } from "node:test";
import { segmentsOf } from "../../src/domain/path.ts";
import type { Segment } from "../../src/domain/segment.ts";
import { textOf } from "../../src/domain/segment.ts";
import { append } from "../../src/features/append.ts";
import { fromWin32 } from "../../src/features/from-win32.ts";
import { name, win32 } from "../domain/fixtures.ts";

await test("appending and converting 200,000 Windows names is total", () => {
  const size = 200_000;
  const segment = name(win32, "a");
  const check = () => {
    const names = Array<Segment<"win32">>(size).fill(segment);
    const directory = win32.directory(names);
    const file = win32.file(segment);
    const joined = append(directory, file);
    const converted = fromWin32(joined);
    assert.equal(segmentsOf(converted).length, size + 1);
    const isA = (name: Segment<"posix">) => textOf(name) === "a";
    assert.equal(segmentsOf(converted).every(isA), true);
  };
  assert.doesNotThrow(check);
});
