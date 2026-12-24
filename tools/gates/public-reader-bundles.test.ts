import assert from "node:assert/strict";
import { test } from "node:test";
import { bundle, facadeModule } from "./tree-bundle.fixtures.ts";

const markers = {
  posix: "[/\\0]",
  win32: "CONIN",
  url: "decodeURIComponent",
};

const throwMarker = "throw Error(";

for (const [target, ownMarker] of Object.entries(markers)) {
  await test(target + " safe reader bundles only its own reader", context => {
    const entry = (reader: string) =>
      `import { ${target} } from ${facadeModule}\n`
      + `console.log(${target}.${reader})`;
    const safe = bundle(context, entry("safeParse"));
    const throwing = bundle(context, entry("parse"));
    assert.ok(throwing.includes(throwMarker));
    assert.ok(safe.includes(ownMarker));
    assert.ok(!safe.includes(throwMarker));
    for (const [other, marker] of Object.entries(markers)) {
      if (other !== target) {
        assert.ok(!safe.includes(marker), marker);
      }
    }
  });
}
