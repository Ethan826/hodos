import assert from "node:assert/strict";
import { test } from "node:test";
import { bundle, facadeModule } from "./tree-bundle.fixtures.ts";

const marker = '"native"';

for (const [entry, member] of [
  ["posix", "posix.parse"],
  ["posix", "posix"],
  ["textOf", "textOf"],
] as const) {
  await test(member + " leaves out both native path services", context => {
    const native = bundle(
      context,
      `import { posixPaths, win32Paths } from ${facadeModule}
console.log(posixPaths, win32Paths)`,
    );
    assert.ok(
      native.includes(marker),
      "the native services retain their target",
    );
    const code = bundle(
      context,
      `import { ${entry} } from ${facadeModule}\nconsole.log(${member})`,
    );
    assert.ok(!code.includes(marker), "the bundle omitted the native target");
  });
}

const readerBundles = [
  { entry: "posixPaths", retained: "reservedRoot", omitted: "shareThenRest" },
  { entry: "win32Paths", retained: "shareThenRest", omitted: "reservedRoot" },
];

for (const { entry, retained, omitted } of readerBundles) {
  await test(entry + " bundles only its own reader", context => {
    const code = bundle(
      context,
      `import { ${entry} } from ${facadeModule}\nconsole.log(${entry})`,
    );
    assert.ok(code.includes(retained), entry + " should retain " + retained);
    assert.ok(!code.includes(omitted), entry + " should omit " + omitted);
  });
}
