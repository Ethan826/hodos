import assert from "node:assert/strict";
import { test } from "node:test";
import * as forEffect from "../../src/facade/effect/index.ts";
import * as forFpTs from "../../src/facade/fp-ts/index.ts";
import * as forNeverthrow from "../../src/facade/neverthrow/index.ts";
import * as main from "../../src/facade/index.ts";

const names = (value: object) => Object.keys(value).sort().join(" ");
const listed = (...groups: ReadonlyArray<string>) =>
  groups.join(" ").split(" ").sort().join(" ");

const shared = "anchorOf append endpointOf equals segmentsOf targetOf textOf";
const targets = "posix url win32";
const common =
  "directory directoryFrom empty extension file parse parseLenient render "
  + "segment uploadSegment withExtension";
const only = {
  posix: "fromWin32 root",
  win32: "drive rootOf share",
  url: "root",
};
const schemas = "PathFromString ReducerAppend SegmentFromString";
const interfaces = "EqPath MonoidDirectory";

await test("each adapter exports exactly the names of its design", () => {
  const top = listed(shared, targets, "posixPaths win32Paths");
  assert.equal(names(forNeverthrow), top);
  assert.equal(names(forEffect), listed(top, "Paths native"));
  assert.equal(
    names(forFpTs),
    listed(shared, targets, "native PosixPathsProvider Win32PathsProvider"),
  );
});

await test("native operations and services expose only approved names", () => {
  const native = listed(common, "rootOf");
  assert.equal(names(forFpTs.native), listed(native, interfaces));
  assert.equal(names(forEffect.native), "PathFromString SegmentFromString");
  for (const system of ["posixPaths", "win32Paths"] as const) {
    assert.equal(names(forEffect[system]), listed(native, "ReducerAppend"));
    assert.equal(names(forNeverthrow[system]), native);
  }
});

for (const target of ["posix", "win32", "url"] as const) {
  await test(`each adapter has every function of ${target}`, () => {
    const functions = listed(common, only[target]);
    assert.equal(names(forNeverthrow[target]), functions);
    assert.equal(names(forEffect[target]), listed(functions, schemas));
    assert.equal(names(forFpTs[target]), listed(functions, interfaces));
  });
  await test(`${target} shares total operations with the main entry`, () => {
    for (const member of [
      "directory",
      "empty",
      "file",
      "render",
      "withExtension",
    ] as const) {
      for (const adapter of [forEffect, forFpTs, forNeverthrow]) {
        assert.equal(adapter[target][member], main[target][member], member);
      }
    }
  });
}

await test("target-specific operations match the main entry", () => {
  for (const adapter of [forEffect, forFpTs, forNeverthrow]) {
    assert.equal(adapter.posix.root, main.posix.root);
    assert.equal(adapter.posix.fromWin32, main.posix.fromWin32);
    assert.equal(adapter.url.root, main.url.root);
    assert.equal(adapter.win32.drive, main.win32.drive);
    assert.equal(adapter.win32.rootOf, main.win32.rootOf);
  }
});

await test("native total operations are shared by all services", () => {
  const services = [
    forEffect.posixPaths,
    forEffect.win32Paths,
    forFpTs.native,
    forNeverthrow.posixPaths,
    forNeverthrow.win32Paths,
  ];
  for (const service of services) {
    for (const member of [
      "directory",
      "empty",
      "file",
      "rootOf",
      "withExtension",
    ] as const) {
      assert.equal(service[member], main.posixPaths[member], member);
    }
  }
});
