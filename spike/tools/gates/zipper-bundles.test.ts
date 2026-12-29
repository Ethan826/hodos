import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { repository } from "./lint-fixtures.ts";
import { peers } from "./package.fixtures.ts";
import { bundle } from "./tree-bundle.fixtures.ts";

const entryOf = (folder: string) =>
  JSON.stringify(join(repository, "src/facade", folder, "index.ts"));

/** Texts of the zippers, and what each one is for. */
const markers = {
  tree: "hodos/Tree",
  zipper: "hodos/Zipper",
  unfold: "doublings",
  missing: "MissingEntry",
  parent: "NoParent",
  taken: "NameTaken",
  repeated: "RepeatedName",
  steps: "hasFailed",
  route: "hodos/Route",
};
type Marker = keyof typeof markers;
const allMarkers: ReadonlyArray<Marker> = [
  "tree",
  "zipper",
  "unfold",
  "missing",
  "parent",
  "taken",
  "repeated",
  "steps",
  "route",
];
const markersIn = (code: string) =>
  allMarkers.filter(marker => code.includes(markers[marker]));

const external = peers.map(peer => "--external=" + peer);
const importedIn = (code: string) =>
  peers.filter(peer => new RegExp(`from ["']${peer}(?:/|["'])`).test(code));
const whole = (entry: string) =>
  `import * as library from ${entry}\nconsole.log(library)`;

await test("the zipper entry has every marker, and no library", context => {
  const code = bundle(context, whole(entryOf("zipper")), external);
  assert.deepEqual(markersIn(code), allMarkers);
  assert.deepEqual(importedIn(code), []);
});

/** `RepeatedName` and the routes are in the entries for routes too. */
const ofRoutes: ReadonlyArray<Marker> = ["repeated", "route"];

await test("the other entries have nothing of the zippers", context => {
  for (const folder of ["", ...peers])
    assert.deepEqual(
      markersIn(bundle(context, whole(entryOf(folder)), external)),
      [],
      folder,
    );
  for (const folder of ["", ...peers.map(peer => peer + "/")])
    assert.deepEqual(
      markersIn(bundle(context, whole(entryOf(folder + "routes")), external)),
      ofRoutes,
      folder,
    );
});

for (const peer of peers)
  await test(`${peer}/zipper imports only its own library`, context => {
    const code = bundle(context, whole(entryOf(peer + "/zipper")), external);
    assert.ok(code.includes(markers.zipper));
    assert.deepEqual(importedIn(code), [peer]);
  });

/**
 * What a program that uses one function has in its bundle. Whatever makes a
 * zipper has `unfold` too, because `console.log` shows the way to its focus.
 */
const alone: ReadonlyArray<readonly [string, ReadonlyArray<Marker>]> = [
  ["extract", ["tree", "zipper"]],
  ["children", ["tree", "zipper", "unfold"]],
  ["zipper", ["tree", "zipper", "unfold"]],
  ["tree", ["tree", "repeated"]],
  ["safeDown", ["tree", "zipper", "unfold", "missing"]],
  ["safeFollow", ["tree", "zipper", "unfold", "missing"]],
  ["safeUp", ["tree", "zipper", "unfold", "parent"]],
  ["replace", ["tree", "zipper", "unfold"]],
  ["edit", ["tree", "zipper", "unfold"]],
  ["safeInsert", ["tree", "zipper", "unfold", "taken"]],
  ["safeRemove", ["tree", "zipper", "unfold", "parent"]],
  ["safeRename", ["tree", "zipper", "unfold", "parent", "taken"]],
  ["segments", ["zipper", "unfold"]],
  ["root", ["tree", "zipper", "unfold"]],
  ["extend", ["tree", "zipper", "unfold"]],
  ["map", ["tree", "zipper", "unfold"]],
  ["safeTraverse", ["tree", "zipper", "unfold", "steps"]],
  ["routeTree", ["tree", "repeated"]],
];

for (const [name, kept] of alone)
  await test(`a bundle of ${name} alone leaves out the rest`, context => {
    const code = bundle(
      context,
      `import { ${name} } from ${entryOf("zipper")}\nconsole.log(${name})`,
    );
    assert.deepEqual([...markersIn(code)].sort(), [...kept].sort());
  });

await test("the instances of fp-ts leave a bundle that has none", context => {
  const entry = entryOf("fp-ts/zipper");
  const using = (name: string) =>
    `import { ${name} } from ${entry}\nconsole.log(${name})`;
  const name = "hodos-path/Zipper";
  for (const other of ["down", "traverse", "extend"])
    assert.ok(!bundle(context, using(other), external).includes(name), other);
  assert.ok(bundle(context, using("Comonad"), external).includes(name));
});

await test("only the functions for promises wait for them", context => {
  const using = (name: string) =>
    `import { ${name} } from ${entryOf("zipper")}\nconsole.log(${name})`;
  const codes = ["safeTraverse", "extend", "safeDown"].map(name =>
    bundle(context, using(name)),
  );
  for (const code of codes) assert.doesNotMatch(code, /await|Concurrency/);
  assert.match(bundle(context, using("traverseAsync")), /await/);
});
