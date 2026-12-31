import assert from "node:assert/strict";
import { test } from "node:test";
import { ESLint } from "eslint";
import { fixtureProject } from "./lint-fixtures.ts";
import { pathFromRoot } from "./system-path.ts";

// Two files of the zippers may do what no other file of `src` may. Each test
// also asks the files beside them, and what the two files still may not do.

const promises = "src/facade/zipper/promises.ts";
const instances = "src/facade/fp-ts/zipper/instances.ts";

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

const registration = [
  'declare module "fp-ts/HKT.js" {',
  "  interface URItoKind2<E, A> { readonly probe: readonly [E, A] }",
  "}",
  "export {}",
].join("\n");
const ambient =
  "Ambient modules, global declarations and namespaces are forbidden.";

await test("only instances.ts may add to the types of fp-ts", async context => {
  const others = [
    promises,
    "src/facade/fp-ts/zipper/index.ts",
    "src/facade/fp-ts/instances.ts",
    "src/facade/zipper/instances.ts",
  ];
  const files = [instances, ...others].map(
    path => [path, registration] as const,
  );
  const found = await lint(context, Object.fromEntries(files));
  assert.ok(!(found[instances] ?? []).includes(ambient));
  for (const path of others) assert.ok(found[path]?.includes(ambient), path);
  // Each of these alone is refused in the one file as well.
  for (const code of [
    "declare global { interface X { readonly a: 1 } }\nexport {}",
    'declare module "effect" { interface X { readonly a: 1 } }\nexport {}',
    'declare module "fp-ts/HKT" { interface X { readonly a: 1 } }\nexport {}',
    "export namespace Y { export type Z = 1 }",
  ]) {
    const wrong = await lint(context, { [instances]: code });
    assert.ok(wrong[instances]?.includes(ambient), code);
  }
  const wrong = await lint(context, { [instances]: waiting });
  assert.ok(wrong[instances]?.includes("No Promise in core code."));
});
