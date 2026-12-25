import assert from "node:assert/strict";
import type { Segment } from "../../src/facade/index.ts";
import {
  append,
  equals,
  posix,
  segmentsOf,
  textOf,
  win32,
} from "../../src/facade/index.ts";
import { measureWork } from "./cost-measurement.fixtures.ts";

const directory = (size: number) => {
  const result = win32.safeDirectoryFrom(Array<string>(size).fill("a"));
  assert.ok(result.success);
  return result.data;
};

const strict = (size: number) => {
  const text = "Z:\\" + "a\\".repeat(size);
  const read = win32.safeParse("abs", "dir", text);
  assert.ok(read.success);
  assert.equal(segmentsOf(read.data).length, size);
  const bad = win32.safeParse("abs", "file", text + "?");
  assert.ok(!bad.success);
  assert.deepEqual(bad.error, {
    code: "InvalidName",
    position: size,
    reason: { code: "ForbiddenCharacter", index: 0 },
  });
};

const lenient = (size: number) => {
  const text = "z:/" + "a//".repeat(size);
  const read = win32.safeParseLenient("abs", "dir", text);
  assert.ok(read.success);
  assert.equal(segmentsOf(read.data).length, size);
  const bad = win32.safeParseLenient("abs", "file", text + "?");
  assert.ok(!bad.success);
  assert.deepEqual(bad.error, {
    code: "InvalidName",
    position: size,
    reason: { code: "ForbiddenCharacter", index: 0 },
  });
};

const holes = (size: number) => {
  const texts = new Array<string>(size);
  texts[0] = "a";
  texts[size - 1] = "b";
  const path = win32.safeDirectoryFrom(texts);
  assert.ok(path.success);
  assert.equal(segmentsOf(path.data).length, 2);
  texts[size - 1] = "?";
  const result = win32.safeDirectoryFrom(texts);
  assert.ok(!result.success);
  assert.deepEqual(result.error, {
    code: "InvalidName",
    position: size - 1,
    reason: { code: "ForbiddenCharacter", index: 0 },
  });
};

const join = (size: number) => {
  const first = append(win32.drive("Z"), directory(size));
  const second = directory(size);
  const joined = append(first, second);
  assert.equal(segmentsOf(joined).length, size * 2);
  assert.equal(win32.render(joined) === "Z:\\" + "a\\".repeat(size * 2), true);
};

const compare = (size: number) => {
  const first = directory(size);
  const second = directory(size);
  assert.equal(equals(first, second), true);
  const last = win32.safeSegment("b");
  assert.ok(last.success);
  const different = append(directory(size - 1), win32.directory([last.data]));
  assert.equal(equals(first, different), false);
};

const convert = (size: number) => {
  const first = directory(size);
  const converted = posix.fromWin32(first);
  assert.equal(segmentsOf(converted).length, size);
  const isA = (name: Segment<"posix">) => textOf(name) === "a";
  assert.equal(segmentsOf(converted).every(isA), true);
};

const shares = (size: number) => {
  const server = "S".repeat(size);
  const name = "d".repeat(size);
  const share = win32.safeShare(server, name);
  assert.ok(share.success);
  assert.equal(
    win32.render(share.data) === "\\\\" + server + "\\" + name + "\\",
    true,
  );
  const text = "\\\\" + server + "\\" + name + "\\";
  const strict = win32.safeParse("abs", "dir", text);
  const lenient = win32.safeParseLenient(
    "abs",
    "dir",
    "//" + server + "/" + name,
  );
  assert.ok(strict.success);
  assert.ok(lenient.success);
  assert.equal(equals(strict.data, lenient.data), true);
  const bad = win32.safeShare(server, name + ".");
  assert.ok(!bad.success);
  assert.deepEqual(bad.error, {
    code: "InvalidShareName",
    reason: { code: "TrailingDotOrSpace", index: size },
  });
  const badServer = win32.safeShare(server + "?", name);
  assert.ok(!badServer.success);
  assert.deepEqual(badServer.error, { code: "InvalidServer" });
};

const runs = (size: number) => {
  const text = "a" + ". ".repeat(size);
  const withEnd = text + "b";
  const strict = win32.safeParse("rel", "file", withEnd);
  assert.ok(strict.success);
  assert.equal(win32.render(strict.data) === withEnd, true);
  const failure = win32.safeParse("rel", "file", text);
  assert.ok(!failure.success);
  assert.deepEqual(failure.error, {
    code: "InvalidName",
    position: 0,
    reason: { code: "TrailingDotOrSpace", index: 1 },
  });
  const separatorRun = "Z:" + "/".repeat(size) + withEnd;
  const lenient = win32.safeParseLenient("abs", "file", separatorRun);
  assert.ok(lenient.success);
  assert.equal(win32.render(lenient.data) === "Z:\\" + withEnd, true);
  const lenientFailure = win32.safeParseLenient("rel", "file", text);
  assert.ok(!lenientFailure.success);
  assert.deepEqual(lenientFailure.error, {
    code: "InvalidName",
    position: 0,
    reason: { code: "TrailingDotOrSpace", index: 1 },
  });
  const shareFailure = win32.safeShare("server", text);
  assert.ok(!shareFailure.success);
  assert.deepEqual(shareFailure.error, {
    code: "InvalidShareName",
    reason: { code: "TrailingDotOrSpace", index: 1 },
  });
  const last = win32.safeSegment(withEnd + "\ud800");
  assert.ok(!last.success);
  assert.deepEqual(last.error, {
    code: "UnpairedSurrogate",
    index: withEnd.length,
  });
};

/** A strict reader must refuse the first empty name in a separator run. */
const strictSeparators = (size: number) => {
  const text = "Z:\\" + "\\".repeat(size) + "a";
  const read = win32.safeParse("abs", "file", text);
  assert.ok(!read.success);
  assert.deepEqual(read.error, {
    code: "InvalidName",
    position: 0,
    reason: { code: "EmptySegment" },
  });
};

/** Long admitted names and share roots also exercise the path operations. */
const longPaths = (size: number) => {
  const server = "S".repeat(size);
  const name = "a" + ". ".repeat(size) + "b";
  const root = win32.safeShare(server, name);
  const child = win32.safeDirectoryFrom([name, name]);
  assert.ok(root.success && child.success);
  const joined = append(root.data, child.data);
  const text = "\\\\" + server + "\\" + name + "\\" + name + "\\" + name + "\\";
  assert.equal(win32.render(joined) === text, true);
  const read = win32.safeParse("abs", "dir", text);
  assert.ok(read.success);
  assert.equal(equals(joined, read.data), true);
  const different = win32.safeShare(server, name.slice(0, -1) + "c");
  assert.ok(different.success);
  assert.equal(equals(joined, append(different.data, child.data)), false);
  const converted = posix.fromWin32(child.data);
  assert.equal(posix.render(converted) === name + "/" + name + "/", true);
};

/**
 * Interior dots and spaces exercise the scan for trailing dots and spaces.
 * The run is small enough for a quadratic scan to finish within the 12-second
 * sample timeout so the growth limit can reject it.
 */
const backtracking = (size: number) => {
  const text = "a" + ". ".repeat(size) + "b";
  const reading = win32.safeParse("rel", "file", text);
  assert.ok(reading.success);
  assert.equal(win32.render(reading.data) === text, true);
};

/**
 * Repeated names exercise directory construction as the list grows. The list
 * is small enough for quadratic copying to finish within the 12-second sample
 * timeout so the growth limit can reject it.
 */
const copying = (size: number) => {
  const name = win32.safeSegment("a");
  assert.ok(name.success);
  const names = Array<typeof name.data>(size).fill(name.data);
  const path = win32.directory(names);
  assert.equal(segmentsOf(path).length, size);
};

const workloads = {
  strict,
  lenient,
  holes,
  join,
  compare,
  convert,
  shares,
  runs,
  strictSeparators,
  longPaths,
  backtracking,
  copying,
};
const [workload, rawSize, repetitions] = process.argv.slice(2);
const size = Number(rawSize);
assert.ok(Number.isSafeInteger(size) && size > 0);
const selected = Object.entries(workloads).find(([name]) => name === workload);
assert.ok(selected !== undefined);
const [, run] = selected;
run(128);
const work = () => {
  run(size);
};
console.log(JSON.stringify(measureWork(work, repetitions)));
