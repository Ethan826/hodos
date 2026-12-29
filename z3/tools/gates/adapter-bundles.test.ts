import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { repository } from "./lint-fixtures.ts";
import { bundle, facadeModule } from "./tree-bundle.fixtures.ts";

await test("the main bundle imports none of the adapter peers", context => {
  const source = `import * as main from ${facadeModule}\nconsole.log(main)`;
  const code = bundle(context, source, [
    "--external=effect",
    "--external=fp-ts",
    "--external=neverthrow",
  ]);
  assert.match(code, /directoryFrom/);
  assert.doesNotMatch(code, /from ["'](?:effect|fp-ts|neverthrow)(?:\/|["'])/);
});

const posixReader = "reservedRoot";
const windowsReader = "shareThenRest";
const services = [
  ["effect", "posixPaths", posixReader, windowsReader],
  ["effect", "win32Paths", windowsReader, posixReader],
  ["fp-ts", "PosixPathsProvider", posixReader, windowsReader],
  ["fp-ts", "Win32PathsProvider", windowsReader, posixReader],
  ["neverthrow", "posixPaths", posixReader, windowsReader],
  ["neverthrow", "win32Paths", windowsReader, posixReader],
] as const;

const program = (adapter: string, name: string) => {
  const entry = join(repository, "src/facade", adapter, "index.ts");
  const source = JSON.stringify(entry);
  return `import { ${name} } from ${source}\nconsole.log(${name})`;
};

for (const [adapter, name, kept, omitted] of services) {
  await test(`${adapter}: ${name} bundles only its reader`, context => {
    const code = bundle(context, program(adapter, name));
    assert.ok(code.includes(kept), "keeps " + kept);
    assert.ok(!code.includes(omitted), "omits " + omitted);
  });
}
