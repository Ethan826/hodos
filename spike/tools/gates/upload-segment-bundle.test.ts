import assert from "node:assert/strict";
import { test } from "node:test";
import { bundle, facadeModule } from "./tree-bundle.fixtures.ts";

const uploadMarker = "LookAlikeName";

for (const target of ["posix", "win32", "url"]) {
  const importing = (member: string) =>
    "import { "
    + target
    + " } from "
    + facadeModule
    + "\n"
    + "console.log("
    + target
    + "."
    + member
    + ")";

  for (const member of ["parse", "segment"]) {
    await test(target + "." + member + " omits upload rules", context => {
      assert.equal(
        bundle(context, importing(member)).includes(uploadMarker),
        false,
      );
    });
  }

  await test(target + ".uploadSegment bundles upload rules", context => {
    const code = bundle(context, importing("uploadSegment"));
    assert.ok(code.includes(uploadMarker));
  });
}
