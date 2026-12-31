import assert from "node:assert/strict";
import { test } from "node:test";
import { ESLint } from "eslint";
import { fixtureProject } from "./lint-fixtures.ts";
import { pathFromRoot } from "./system-path.ts";

// One file of the zippers may do what no other file of `src` may. The tests
// also ask the files beside it, and what the file itself still may not do.

const promises = "src/facade/zipper/promises.ts";

const lint = async (
  context: Parameters<typeof fixtureProject>[0],
  files: Readonly<Record<string, string>>,
) => {
  const root = fixtureProject(context, files);
  const eslint = new ESLint({ cwd: root });
  const results = await eslint.lintFiles(Object.keys(files));
  return Object.fromEntries(
    results.map(({ filePath, messages }) => [
      pathFromRoot(root, filePath),
      [...new Set(messages.map(({ message }) => message))].sort(),
    ]),
  );
};

const waiting = [
  "export const f = async (items: Iterable<number>): Promise<number> => {",
  "  const results: Array<number> = []",
  "  let count = 0",
  "  for (const item of items) {",
  "    results[count] = await Promise.resolve(item)",
  "    count += 1",
  "  }",
  "  return count",
  "}",
].join("\n");

await test("only promises.ts may wait, loop, and count", async context => {
  const others = [
    "src/facade/zipper/other.ts",
    "src/facade/promises.ts",
    "src/facade/effect/zipper/promises.ts",
    "src/facade/fp-ts/zipper/promises.ts",
    "src/domain/promises.ts",
    "src/features/promises.ts",
    "src/format/promises.ts",
  ];
  const waitingAt = (path: string): readonly [string, string] => [
    path,
    waiting,
  ];
  const files = [promises, ...others].map(waitingAt);
  const found = await lint(context, Object.fromEntries(files));
  assert.deepEqual(found[promises], []);
  for (const path of others) {
    const messages = (found[path] ?? []).join("\n");
    assert.match(messages, /No Promise in core code/, path);
    assert.match(messages, /No async function in core code/, path);
    assert.match(messages, /Unexpected loop/, path);
    assert.match(messages, /Unexpected let/, path);
    assert.match(messages, /Modifying an existing object\/array/, path);
  }
});

await test("promises.ts keeps every other rule", async context => {
  const found = await lint(context, {
    [promises]: [
      "export const f = (go: boolean) => {",
      "  while (go) { }",
      "  throw new Error('no')",
      "}",
      "export const g = () => new Promise(() => 1)",
      "export const h = (e: { _tag: string }) => e._tag",
      "declare global { interface X { readonly a: 1 } }",
    ].join("\n"),
  });
  const messages = (found[promises] ?? []).join("\n");
  assert.match(messages, /not while/);
  assert.match(messages, /not throw/);
  assert.match(messages, /No Promise in core code/);
  assert.match(messages, /Do not read _tag/);
  assert.match(messages, /Ambient modules/);
});
