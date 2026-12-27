import assert from "node:assert/strict";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import * as fc from "fast-check";
import { posix, win32 } from "../../src/facade/index.ts";
import type { Observed, System } from "./disk-files.fixtures.ts";
import {
  createFile,
  observe,
  problemsOf,
  temporaryFolder,
} from "./disk-files.fixtures.ts";
import type { Asked } from "./disk-names.fixtures.ts";
import {
  askedFiles,
  longest,
  posixOnly,
  twins,
  unassigned,
  uploadNames,
} from "./disk-names.fixtures.ts";
import { sample } from "./property-seed.ts";

// Creates files under the names that Hodos accepts, and compares what the disk
// lists with what was asked for. Each file has an empty folder of its own, so
// a wrong name, a second file and a file in another place all show. Everything
// is below one temporary folder.
//
// The test uses the system that it runs on. It asks only Node, and
// `real-windows.fixtures.ts` asks .NET too.

const system = process.platform;

await test("the disk has each file under the name that was asked", context => {
  const root = temporaryFolder(context);
  const refusals: Array<string> = [];
  const check = (asked: Asked, index: number): ReadonlyArray<string> => {
    const content = "file " + String(index);
    const observed = observe(join(root, String(index)), asked, content);
    if (observed.refusal !== "none") refusals.push(observed.refusal);
    const label = `${JSON.stringify(asked)}, seed ${String(sample.seed)}: `;
    return problemsOf(system, asked, content, observed).map(
      problem => label + problem,
    );
  };
  assert.deepEqual(askedFiles.flatMap(check), []);
  // A file outside its own folder would be one more entry here.
  assert.equal(readdirSync(root).length, askedFiles.length);
  assert.ok(askedFiles.length >= 2 * sample.numRuns + 20);
  const refused = system === "darwin" ? ["EILSEQ"] : [];
  assert.deepEqual(refusals, refused);
  const files = String(askedFiles.length - refusals.length);
  context.diagnostic(`seed ${String(sample.seed)}: ${files} files`);
});

await test("a second name for one file never replaces the first", context => {
  const root = temporaryFolder(context);
  const inFolder = (kind: string, name: string): Asked => ({
    folders: [],
    name,
    check: kind === "case" ? "uploadSegment" : "segment",
  });
  for (const { kind, first, second } of twins) {
    const folder = join(root, kind);
    mkdirSync(folder);
    assert.equal(createFile(folder, inFolder(kind, first), "first"), "none");
    const refusal = createFile(folder, inFolder(kind, second), "second");
    assert.equal(readFileSync(join(folder, first), "utf8"), "first");
    const listed = readdirSync(folder);
    // One file and a refusal, or two files.
    assert.equal(listed.length, refusal === "none" ? 2 : 1, kind);
    assert.ok(["none", "EEXIST"].includes(refusal), refusal);
    if (system === "linux") assert.equal(refusal, "none", kind);
    if (system === "win32") {
      assert.equal(refusal, kind === "case" ? "EEXIST" : "none", kind);
    }
  }
});

await test("the disk refuses 256 bytes, and nothing is left", context => {
  const root = temporaryFolder(context);
  const name = "a".repeat(256);
  assert.equal(posix.safeUploadSegment(name).success, false);
  const asked: Asked = { folders: [], name, check: "segment" };
  // Windows gives ENOENT for a name that is too long.
  const codes = ["ENAMETOOLONG", "ENOENT"];
  assert.ok(codes.includes(createFile(root, asked, "")));
  assert.deepEqual(readdirSync(root), []);
});

await test("the names of the test reach every rule", async () => {
  const names = askedFiles.map(({ name }) => name);
  for (const name of longest) {
    assert.equal(Buffer.byteLength(name), 255);
    assert.ok(posix.safeUploadSegment(name).success, name);
    assert.ok(names.includes(name));
  }
  // Windows would drop the end of these, or open a device.
  for (const name of posixOnly) {
    assert.equal(win32.safeSegment(name).success, false, name);
    assert.equal(names.includes(name), system !== "win32", name);
  }
  const uploads = await fc.sample(uploadNames, sample);
  const isRefused = (name: string) => !posix.safeUploadSegment(name).success;
  assert.deepEqual(uploads.filter(isRefused), []);
  assert.ok(new Set(uploads).size > uploads.length / 2);
  assert.ok(askedFiles.some(({ folders }) => folders.length === 3));
});

const example: Asked = {
  folders: ["b"],
  name: "caf\u00e9.",
  check: "segment",
};
const right: Observed = {
  refusal: "none",
  listed: ["b", "caf\u00e9."],
  content: "1",
};
const problems = (on: System, change: Partial<Observed>, asked = example) =>
  problemsOf(on, asked, "1", { ...right, ...change });

await test("the comparison refuses each wrong answer of a disk", () => {
  for (const on of ["linux", "win32", "darwin"] as const) {
    assert.deepEqual(problems(on, {}), []);
    for (const listed of [
      [],
      ["(0 entries)"],
      ["b", "(2 entries)"],
      ["b"],
      ["b", "caf\u00e9"],
      ["b", "CAF\u00c9."],
      ["b", "caf\u00e9.", "c"],
      ["caf\u00e9.", "b"],
    ]) {
      assert.equal(problems(on, { listed }).length, 1, listed.join());
    }
    assert.equal(problems(on, { content: "2" }).length, 1);
    assert.equal(problems(on, { refusal: "EINVAL" }).length, 1);
    assert.equal(problems(on, { refusal: "EILSEQ" }).length, 1);
  }
});

await test("only macOS may change a form or refuse a character", () => {
  const listed = ["b", "cafe\u0301."];
  const unknown = { ...example, name: unassigned };
  for (const on of ["linux", "win32"] as const) {
    assert.equal(problems(on, { listed }).length, 1);
    assert.equal(problems(on, { refusal: "EILSEQ" }, unknown).length, 1);
  }
  assert.deepEqual(problems("darwin", { listed }), []);
  assert.deepEqual(problems("darwin", { refusal: "EILSEQ" }, unknown), []);
  const denied = problems("darwin", { refusal: "EACCES" }, unknown);
  assert.equal(denied.length, 1);
  // It never composes: an asked accent stays apart.
  const apart = { ...example, name: "cafe\u0301." };
  assert.equal(problems("darwin", {}, apart).length, 1);
});
