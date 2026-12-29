import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { repository } from "./lint-fixtures.ts";
import { peers } from "./package.fixtures.ts";
import { bundle, facadeModule } from "./tree-bundle.fixtures.ts";

const entryOf = (folder: string) =>
  JSON.stringify(join(repository, "src/facade", folder, "index.ts"));

/** Bundles an entry, and leaves the imports of every library as they are. */
const whole = (context: Parameters<typeof bundle>[0], entry: string) =>
  bundle(
    context,
    `import * as library from ${entry}\nconsole.log(library)`,
    peers.map(peer => "--external=" + peer),
  );

/** The libraries that a bundle imports. */
const importedIn = (code: string) =>
  peers.filter(peer => new RegExp(`from ["']${peer}(?:/|["'])`).test(code));

for (const peer of peers) {
  await test(`${peer}/routes imports only its own library`, context => {
    const code = whole(context, entryOf(peer + "/routes"));
    assert.ok(code.includes("UnknownParameter"));
    assert.deepEqual(importedIn(code), [peer]);
  });

  await test(`the paths of ${peer} have nothing of the routes`, context => {
    const code = whole(context, entryOf(peer));
    assert.deepEqual(importedIn(code), [peer]);
    assert.ok(!code.includes("UnknownParameter"));
  });
}

await test("the entries without a library import none", context => {
  for (const entry of [facadeModule, entryOf("routes")])
    assert.deepEqual(importedIn(whole(context, entry)), []);
});

/** Texts of the sentences, and of what throws. */
const explaining = ["is not spelled as", "throw Error("];
/** Those, and a text of the writer, which `parse` also needs. */
const markers = ["UndeclaredValue", ...explaining];
/** Text that renames a tag, which only `describeFailure` needs. */
const renaming = 'case "_tag"';

for (const peer of peers) {
  const entry = entryOf(peer + "/routes");
  const using = (name: string) =>
    `import { ${name} } from ${entry}\nconsole.log(${name})`;
  await test(`${peer}: parseLenient alone leaves out the rest`, context => {
    const code = bundle(context, using("parseLenient"), ["--external=" + peer]);
    assert.ok(code.includes("MissingParameter"));
    for (const marker of [...markers, renaming])
      assert.ok(!code.includes(marker), marker);
  });
  for (const writer of ["render", "renderUrl"])
    await test(`${peer}: ${writer} alone leaves out the rest`, context => {
      const code = bundle(context, using(writer), ["--external=" + peer]);
      assert.ok(code.includes("UndeclaredValue"));
      for (const marker of [...explaining, renaming, "MissingParameter"])
        assert.ok(!code.includes(marker), marker);
    });
  await test(`${peer}: parse alone has no sentences and no throw`, context => {
    const code = bundle(context, using("parse"), ["--external=" + peer]);
    assert.ok(code.includes("MissingParameter"));
    for (const marker of [...explaining, renaming])
      assert.ok(!code.includes(marker), marker);
  });
  await test(`${peer}: param alone has no code of a failure`, context => {
    const code = bundle(context, using("param"), ["--external=" + peer]);
    for (const marker of [...markers, renaming, "MissingParameter"])
      assert.ok(!code.includes(marker), marker);
  });
}

for (const peer of ["effect", "fp-ts"]) {
  await test(`${peer}: describeFailure renames the tag by itself`, context => {
    const entry = entryOf(peer + "/routes");
    const code = bundle(
      context,
      `import { describeFailure } from ${entry}\n`
        + "console.log(describeFailure)",
      ["--external=" + peer],
    );
    assert.ok(code.includes(renaming));
    assert.deepEqual(importedIn(code), []);
  });
}

await test("one key seals a route in every entry", context => {
  const folders = ["routes", ...peers.map(peer => peer + "/routes")];
  const lines = folders.map(
    (folder, index) => `import * as e${String(index)} from ${entryOf(folder)}`,
  );
  const code = bundle(
    context,
    [...lines, "console.log(e0, e1, e2, e3)"].join("\n"),
    peers.map(peer => "--external=" + peer),
  );
  assert.equal(code.split('Symbol("hodos/Route")').length - 1, 1);
});
