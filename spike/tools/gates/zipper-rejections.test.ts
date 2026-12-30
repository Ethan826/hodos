import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { repository } from "./lint-fixtures.ts";

// Node ends a program with exit code 1 when nobody handles a rejected promise.
// The test runner has a handler of its own, so this runs programs of their own.

const moduleAt = (path: string) =>
  JSON.stringify(pathToFileURL(join(repository, path)).href);

const program = (last: string, throwing = -1) =>
  [
    `const throwing = ${String(throwing)};`,
    `import { posix } from ${moduleAt("src/facade/index.ts")};`,
    "import { traverseAsync, tree, zipper } from "
      + moduleAt("src/facade/zipper/index.ts")
      + ";",
    'const entries = ["a", "b", "c", "d"].map((name, index) =>',
    '  [posix.segment(name), tree("posix", index)]);',
    'const focused = zipper(tree("posix", 9, entries));',
    "const fail = value => {",
    "  if (value === throwing) throw new Error(`thrown ${value}`);",
    "  return Promise.reject(new Error(String(value)));",
    "};",
    "const running = traverseAsync(focused, fail, { concurrency: 4 });",
    "await running.catch(error => console.log(error.message));",
    "await new Promise(resolve => setTimeout(resolve, 20));",
    last,
  ].join("\n");

const run = (code: string) =>
  spawnSync(process.execPath, ["--input-type=module", "--eval", code], {
    encoding: "utf8",
  });

await test("several failures leave no unhandled rejection", () => {
  const { status, stdout, stderr } = run(program(""));
  assert.equal(stderr, "");
  assert.deepEqual([status, stdout], [0, "9\n"]);
  const thrown = run(program("", 1));
  assert.equal(thrown.stderr, "");
  assert.deepEqual([thrown.status, thrown.stdout], [0, "thrown 1\n"]);
  const control = run(program('Promise.reject(new Error("control"));'));
  assert.equal(control.status, 1);
  assert.match(control.stderr, /control/);
});
