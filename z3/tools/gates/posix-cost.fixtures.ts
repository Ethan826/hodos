import assert from "node:assert/strict";
import type { Constructors, Target } from "../../src/facade/index.ts";
import {
  append,
  posix,
  segmentsOf,
  textOf,
  url,
} from "../../src/facade/index.ts";
import { measureWork } from "./cost-measurement.fixtures.ts";

/** Drives all public text operations and both targets' name admission. */
const manyNames = (size: number) => {
  const names = Array<string>(size).fill("a");
  const directory = posix.safeDirectoryFrom(names);
  const decoded = url.safeDirectoryFrom(names);
  assert.ok(directory.success);
  assert.ok(decoded.success);
  assert.equal(segmentsOf(decoded.data).length, size);
  const absolute = append(posix.root, directory.data);
  const text = posix.render(absolute);
  const strict = posix.safeParse("abs", "dir", text);
  const lenient = posix.safeParseLenient(
    "abs",
    "dir",
    text.replaceAll("a/", "a//"),
  );
  assert.ok(strict.success);
  assert.ok(lenient.success);
  assert.equal(segmentsOf(strict.data).length, size);
  assert.equal(posix.render(lenient.data) === text, true);
};

/** Checks exact text and the index of a fault at the end of a long name. */
const checkAdmission = <T extends Target>(
  target: Constructors<T>,
  text: string,
) => {
  const admitted = target.safeSegment(text);
  assert.ok(admitted.success);
  assert.equal(textOf(admitted.data) === text, true);
  const refused = target.safeSegment(text + "\ud800");
  assert.ok(!refused.success);
  assert.deepEqual(refused.error, {
    code: "UnpairedSurrogate",
    index: text.length,
  });
  const directory = target.safeDirectoryFrom([text]);
  assert.ok(directory.success);
  const segments = segmentsOf(directory.data);
  assert.equal(segments.length, 1);
  const first = segments[0];
  assert.ok(first !== undefined);
  assert.equal(textOf(first) === text, true);
};

/** Uses a single long name and faults at its last UTF-16 unit. */
const longName = (size: number) => {
  const text = "a".repeat(size);
  checkAdmission(posix, text);
  checkAdmission(url, text);
  const strict = posix.safeParse("rel", "file", text);
  const lenient = posix.safeParseLenient("rel", "dir", text);
  assert.ok(strict.success);
  assert.ok(lenient.success);
  assert.equal(posix.render(strict.data) === text, true);
  assert.equal(posix.render(lenient.data) === text + "/", true);
};

const [workload, rawSize, repetitions] = process.argv.slice(2);
const size = Number(rawSize);
assert.ok(Number.isSafeInteger(size) && size > 0);
assert.ok(workload === "names" || workload === "units");
const run = workload === "names" ? manyNames : longName;
run(128);
const work = () => {
  run(size);
};
console.log(JSON.stringify(measureWork(work, repetitions)));
